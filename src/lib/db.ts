import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { buildSeedDataset, type SeedDataset } from "./seed";
import {
  PAGE_SIZE,
  isValidMobile,
  normalizeMobile,
  validateStatusTransition,
  type AccountStatus,
  type BankAccount,
  type BankTransaction,
  type TransactionType,
  type UserRecord,
} from "./types";

const IS_READONLY_FS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const LOCAL_DB_PATH = IS_READONLY_FS
  ? path.join("/tmp", "vaultlite-data", "bank-db.json")
  : path.join(process.cwd(), "data", "bank-db.json");

export class DomainError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

let cachedSupabase: SupabaseClient | null = null;
function getSupabase(): SupabaseClient {
  if (!cachedSupabase) {
    cachedSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return cachedSupabase;
}

function readLocalDb(): SeedDataset {
  if (!fs.existsSync(LOCAL_DB_PATH)) {
    const dir = path.dirname(LOCAL_DB_PATH);
    fs.mkdirSync(dir, { recursive: true });
    const seed = buildSeedDataset();
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }
  const raw = fs.readFileSync(LOCAL_DB_PATH, "utf8");
  return JSON.parse(raw) as SeedDataset;
}

function writeLocalDb(data: SeedDataset): void {
  const dir = path.dirname(LOCAL_DB_PATH);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${LOCAL_DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpPath, LOCAL_DB_PATH);
}

let supabaseSeeded = false;
async function ensureSupabaseSeeded(): Promise<void> {
  if (supabaseSeeded) return;
  const supabase = getSupabase();
  const { count, error } = await supabase
    .from("users")
    .select("id", { count: "exact", head: true });
  if (error) {
    throw new DomainError(
      `Supabase query failed (did you run supabase/schema.sql?): ${error.message}`,
      500
    );
  }
  if ((count ?? 0) === 0) {
    const seed = buildSeedDataset();
    await supabase.from("users").insert(
      seed.users.map((u) => ({
        id: u.id,
        name: u.name,
        mobile: u.mobile,
        password_hash: u.passwordHash,
        role: u.role,
        created_at: u.createdAt,
      }))
    );
    await supabase.from("accounts").insert(
      seed.accounts.map((a) => ({
        id: a.id,
        account_number: a.accountNumber,
        user_id: a.userId,
        holder_name: a.holderName,
        mobile: a.mobile,
        balance: a.balance,
        status: a.status,
        id_proof_url: a.idProofUrl,
        id_proof_name: a.idProofName,
        id_proof_type: a.idProofType,
        created_at: a.createdAt,
        updated_at: a.updatedAt,
      }))
    );
    // Insert transactions in chunks of 100
    for (let i = 0; i < seed.transactions.length; i += 100) {
      const chunk = seed.transactions.slice(i, i + 100);
      await supabase.from("transactions").insert(
        chunk.map((t) => ({
          id: t.id,
          transaction_id: t.transactionId,
          account_id: t.accountId,
          account_number: t.accountNumber,
          holder_name: t.holderName,
          mobile: t.mobile,
          type: t.type,
          amount: t.amount,
          balance_after: t.balanceAfter,
          note: t.note,
          created_at: t.createdAt,
        }))
      );
    }
  }
  supabaseSeeded = true;
}

function mapUserRow(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    mobile: String(row.mobile),
    passwordHash: String(row.password_hash),
    role: row.role === "admin" ? "admin" : "user",
    createdAt: String(row.created_at),
  };
}

function mapAccountRow(row: Record<string, unknown>): BankAccount {
  return {
    id: String(row.id),
    accountNumber: String(row.account_number),
    userId: String(row.user_id),
    holderName: String(row.holder_name),
    mobile: String(row.mobile),
    balance: Number(row.balance),
    status: row.status as AccountStatus,
    idProofUrl: row.id_proof_url ? String(row.id_proof_url) : null,
    idProofName: row.id_proof_name ? String(row.id_proof_name) : null,
    idProofType: row.id_proof_type ? String(row.id_proof_type) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapTxnRow(row: Record<string, unknown>): BankTransaction {
  return {
    id: String(row.id),
    transactionId: String(row.transaction_id),
    accountId: String(row.account_id),
    accountNumber: String(row.account_number),
    holderName: String(row.holder_name),
    mobile: String(row.mobile),
    type: row.type as TransactionType,
    amount: Number(row.amount),
    balanceAfter: Number(row.balance_after),
    note: String(row.note ?? ""),
    createdAt: String(row.created_at),
  };
}

function generateTxnId(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `TXN-${datePart}-${rand}`;
}

export async function findUserByMobile(mobile: string): Promise<UserRecord | null> {
  const normalized = normalizeMobile(mobile);
  if (isSupabaseConfigured()) {
    await ensureSupabaseSeeded();
    const { data } = await getSupabase()
      .from("users")
      .select("*")
      .eq("mobile", normalized)
      .maybeSingle();
    return data ? mapUserRow(data) : null;
  }
  const db = readLocalDb();
  return db.users.find((u) => u.mobile === normalized) ?? null;
}

export async function createUser(input: {
  name: string;
  mobile: string;
  passwordHash: string;
}): Promise<UserRecord> {
  const normalized = normalizeMobile(input.mobile);
  if (!isValidMobile(normalized)) {
    throw new DomainError("Please enter a valid 10-digit Indian mobile number.", 400);
  }
  const existing = await findUserByMobile(normalized);
  if (existing) {
    throw new DomainError("A user with this mobile number already exists.", 409);
  }
  const user: UserRecord = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    name: input.name.trim(),
    mobile: normalized,
    passwordHash: input.passwordHash,
    role: "user",
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    await ensureSupabaseSeeded();
    const { error } = await getSupabase().from("users").insert({
      id: user.id,
      name: user.name,
      mobile: user.mobile,
      password_hash: user.passwordHash,
      role: user.role,
      created_at: user.createdAt,
    });
    if (error) throw new DomainError(error.message, 400);
    return user;
  }

  const db = readLocalDb();
  db.users.push(user);
  writeLocalDb(db);
  return user;
}

export async function listAccounts(params: {
  userId?: string;
  search?: string;
  status?: AccountStatus | "ALL";
  page?: number;
  limit?: number;
}): Promise<{
  accounts: BankAccount[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page ?? 1);
  const limit = params.limit ?? PAGE_SIZE;
  const search = params.search?.trim().toLowerCase() ?? "";
  const statusFilter = params.status && params.status !== "ALL" ? params.status : null;

  if (isSupabaseConfigured()) {
    await ensureSupabaseSeeded();
    let query = getSupabase()
      .from("accounts")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });

    if (params.userId) query = query.eq("user_id", params.userId);
    if (statusFilter) query = query.eq("status", statusFilter);
    if (search) {
      query = query.or(
        `holder_name.ilike.%${search}%,mobile.ilike.%${search}%,account_number.ilike.%${search}%`
      );
    }
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const { data, count, error } = await query.range(from, to);
    if (error) throw new DomainError(error.message, 500);
    const total = count ?? 0;
    return {
      accounts: (data ?? []).map(mapAccountRow),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  const db = readLocalDb();
  let filtered = [...db.accounts];
  if (params.userId) {
    filtered = filtered.filter((a) => a.userId === params.userId);
  }
  if (statusFilter) {
    filtered = filtered.filter((a) => a.status === statusFilter);
  }
  if (search) {
    filtered = filtered.filter(
      (a) =>
        a.holderName.toLowerCase().includes(search) ||
        a.mobile.includes(search) ||
        a.accountNumber.toLowerCase().includes(search)
    );
  }
  filtered.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const total = filtered.length;
  const start = (page - 1) * limit;
  return {
    accounts: filtered.slice(start, start + limit),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getAccountById(id: string): Promise<BankAccount | null> {
  if (isSupabaseConfigured()) {
    await ensureSupabaseSeeded();
    const { data } = await getSupabase()
      .from("accounts")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    return data ? mapAccountRow(data) : null;
  }
  const db = readLocalDb();
  return db.accounts.find((a) => a.id === id) ?? null;
}

export async function getAccountByUserId(userId: string): Promise<BankAccount | null> {
  if (isSupabaseConfigured()) {
    await ensureSupabaseSeeded();
    const { data } = await getSupabase()
      .from("accounts")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    return data ? mapAccountRow(data) : null;
  }
  const db = readLocalDb();
  return db.accounts.find((a) => a.userId === userId) ?? null;
}

export async function createAccount(input: {
  userId: string;
  holderName: string;
  mobile: string;
  initialDeposit?: number;
  idProofUrl?: string | null;
  idProofName?: string | null;
  idProofType?: string | null;
}): Promise<BankAccount> {
  const normalized = normalizeMobile(input.mobile);
  if (!isValidMobile(normalized)) {
    throw new DomainError("Please enter a valid 10-digit mobile number.", 400);
  }
  const holderName = input.holderName.trim();
  if (holderName.length < 2) {
    throw new DomainError("Account holder name must be at least 2 characters.", 400);
  }

  const initialDeposit = Number(input.initialDeposit ?? 0);
  if (!Number.isFinite(initialDeposit) || initialDeposit < 0) {
    throw new DomainError("Initial deposit cannot be negative.", 400);
  }

  const now = new Date().toISOString();
  const accountId = `acc-${crypto.randomUUID().slice(0, 8)}`;
  const accountNumber = `BANK-${Math.floor(200000 + Math.random() * 799999)}`;

  if (isSupabaseConfigured()) {
    await ensureSupabaseSeeded();
    // Trap 1: Explicit duplicate mobile check before insert
    const { data: dup } = await getSupabase()
      .from("accounts")
      .select("id")
      .eq("mobile", normalized)
      .maybeSingle();
    if (dup) {
      throw new DomainError(
        "Duplicate blocked: Only 1 bank account is allowed per mobile number.",
        409
      );
    }

    const { data, error } = await getSupabase()
      .from("accounts")
      .insert({
        id: accountId,
        account_number: accountNumber,
        user_id: input.userId,
        holder_name: holderName,
        mobile: normalized,
        balance: Math.round(initialDeposit * 100) / 100,
        status: "ACTIVE",
        id_proof_url: input.idProofUrl ?? null,
        id_proof_name: input.idProofName ?? null,
        id_proof_type: input.idProofType ?? null,
        created_at: now,
        updated_at: now,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new DomainError(
          "Duplicate blocked: Only 1 bank account is allowed per mobile number.",
          409
        );
      }
      throw new DomainError(error.message, 400);
    }

    const created = mapAccountRow(data);
    if (initialDeposit > 0) {
      await getSupabase().from("transactions").insert({
        id: `txn-${crypto.randomUUID().slice(0, 8)}`,
        transaction_id: generateTxnId(),
        account_id: created.id,
        account_number: created.accountNumber,
        holder_name: created.holderName,
        mobile: created.mobile,
        type: "DEPOSIT",
        amount: Math.round(initialDeposit * 100) / 100,
        balance_after: created.balance,
        note: "Opening Deposit",
        created_at: now,
      });
    }
    return created;
  }

  const db = readLocalDb();
  // Trap 1: 1 account per mobile
  if (db.accounts.some((a) => a.mobile === normalized)) {
    throw new DomainError(
      "Duplicate blocked: Only 1 bank account is allowed per mobile number.",
      409
    );
  }

  const created: BankAccount = {
    id: accountId,
    accountNumber,
    userId: input.userId,
    holderName,
    mobile: normalized,
    balance: Math.round(initialDeposit * 100) / 100,
    status: "ACTIVE",
    idProofUrl: input.idProofUrl ?? null,
    idProofName: input.idProofName ?? null,
    idProofType: input.idProofType ?? null,
    createdAt: now,
    updatedAt: now,
  };
  db.accounts.push(created);

  if (initialDeposit > 0) {
    db.transactions.unshift({
      id: `txn-${crypto.randomUUID().slice(0, 8)}`,
      transactionId: generateTxnId(),
      accountId: created.id,
      accountNumber: created.accountNumber,
      holderName: created.holderName,
      mobile: created.mobile,
      type: "DEPOSIT",
      amount: created.balance,
      balanceAfter: created.balance,
      note: "Opening Deposit",
      createdAt: now,
    });
  }
  writeLocalDb(db);
  return created;
}

export async function updateAccount(input: {
  id: string;
  actorRole: "user" | "admin";
  actorUserId: string;
  holderName?: string;
  status?: AccountStatus;
  idProofUrl?: string | null;
  idProofName?: string | null;
  idProofType?: string | null;
}): Promise<BankAccount> {
  const existing = await getAccountById(input.id);
  if (!existing) {
    throw new DomainError("Account not found.", 404);
  }

  if (input.actorRole !== "admin" && existing.userId !== input.actorUserId) {
    throw new DomainError("Access Denied: You can only edit your own account.", 403);
  }

  // Trap 3 + Trap 4: Only Admin can change status, and transitions cannot jump
  let nextStatus = existing.status;
  if (input.status !== undefined) {
    if (input.actorRole !== "admin") {
      throw new DomainError("Access Denied: Only Admin can change account status.", 403);
    }
    const transition = validateStatusTransition(existing.status, input.status);
    if (!transition.ok) {
      throw new DomainError(transition.message, 400);
    }
    nextStatus = input.status;
  }

  const nextHolderName =
    input.holderName !== undefined ? input.holderName.trim() : existing.holderName;
  if (nextHolderName.length < 2) {
    throw new DomainError("Account holder name must be at least 2 characters.", 400);
  }

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    await ensureSupabaseSeeded();
    const { data, error } = await getSupabase()
      .from("accounts")
      .update({
        holder_name: nextHolderName,
        status: nextStatus,
        id_proof_url:
          input.idProofUrl !== undefined ? input.idProofUrl : existing.idProofUrl,
        id_proof_name:
          input.idProofName !== undefined ? input.idProofName : existing.idProofName,
        id_proof_type:
          input.idProofType !== undefined ? input.idProofType : existing.idProofType,
        updated_at: now,
      })
      .eq("id", input.id)
      .select("*")
      .single();
    if (error) throw new DomainError(error.message, 400);
    return mapAccountRow(data);
  }

  const db = readLocalDb();
  const idx = db.accounts.findIndex((a) => a.id === input.id);
  if (idx === -1) throw new DomainError("Account not found.", 404);
  const updated: BankAccount = {
    ...db.accounts[idx],
    holderName: nextHolderName,
    status: nextStatus,
    idProofUrl:
      input.idProofUrl !== undefined ? input.idProofUrl : db.accounts[idx].idProofUrl,
    idProofName:
      input.idProofName !== undefined ? input.idProofName : db.accounts[idx].idProofName,
    idProofType:
      input.idProofType !== undefined ? input.idProofType : db.accounts[idx].idProofType,
    updatedAt: now,
  };
  db.accounts[idx] = updated;
  writeLocalDb(db);
  return updated;
}

export async function deleteAccount(input: {
  id: string;
  actorRole: "user" | "admin";
  actorUserId: string;
}): Promise<void> {
  const existing = await getAccountById(input.id);
  if (!existing) {
    throw new DomainError("Account not found.", 404);
  }
  if (input.actorRole !== "admin" && existing.userId !== input.actorUserId) {
    throw new DomainError("Access Denied", 403);
  }
  if (existing.balance > 0) {
    throw new DomainError(
      "Cannot delete account with non-zero balance. Withdraw remaining funds first.",
      400
    );
  }

  if (isSupabaseConfigured()) {
    await ensureSupabaseSeeded();
    const { error } = await getSupabase().from("accounts").delete().eq("id", input.id);
    if (error) throw new DomainError(error.message, 400);
    return;
  }

  const db = readLocalDb();
  db.accounts = db.accounts.filter((a) => a.id !== input.id);
  db.transactions = db.transactions.filter((t) => t.accountId !== input.id);
  writeLocalDb(db);
}

export async function createTransaction(input: {
  accountId: string;
  actorRole: "user" | "admin";
  actorUserId: string;
  type: TransactionType;
  amount: number;
  note?: string;
}): Promise<{ transaction: BankTransaction; balance: number }> {
  const account = await getAccountById(input.accountId);
  if (!account) {
    throw new DomainError("Bank account not found.", 404);
  }
  if (input.actorRole !== "admin" && account.userId !== input.actorUserId) {
    throw new DomainError("Access Denied: You can only transact on your own account.", 403);
  }

  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new DomainError("Transaction amount must be greater than 0.", 400);
  }

  // Trap 4: Frozen / Closed accounts cannot transact
  if (account.status === "FROZEN") {
    throw new DomainError(
      "Account is Frozen. Only view balance is allowed.",
      403
    );
  }
  if (account.status === "CLOSED") {
    throw new DomainError("Account is Closed. No transactions allowed.", 403);
  }

  // Trap 2: Balance never negative
  if (input.type === "WITHDRAW" && amount > account.balance) {
    throw new DomainError("Insufficient Funds", 400);
  }

  const txnRowId = `txn-${crypto.randomUUID().slice(0, 8)}`;
  const txnId = generateTxnId();
  const note = (input.note ?? "").trim() || (input.type === "DEPOSIT" ? "Cash Deposit" : "Withdrawal");

  if (isSupabaseConfigured()) {
    await ensureSupabaseSeeded();
    const { data, error } = await getSupabase().rpc("perform_bank_transaction", {
      p_account_id: input.accountId,
      p_type: input.type,
      p_amount: amount,
      p_note: note,
      p_txn_id: txnId,
      p_row_id: txnRowId,
    });
    if (error) {
      if (error.message.includes("INSUFFICIENT_FUNDS")) {
        throw new DomainError("Insufficient Funds", 400);
      }
      if (error.message.includes("ACCOUNT_FROZEN")) {
        throw new DomainError("Account is Frozen. Only view balance is allowed.", 403);
      }
      if (error.message.includes("ACCOUNT_CLOSED")) {
        throw new DomainError("Account is Closed. No transactions allowed.", 403);
      }
      throw new DomainError(error.message, 400);
    }
    const row = Array.isArray(data) ? data[0] : data;
    const mapped = mapTxnRow(row as Record<string, unknown>);
    return { transaction: mapped, balance: mapped.balanceAfter };
  }

  const db = readLocalDb();
  const idx = db.accounts.findIndex((a) => a.id === input.accountId);
  if (idx === -1) throw new DomainError("Bank account not found.", 404);
  const current = db.accounts[idx];

  if (current.status === "FROZEN") {
    throw new DomainError("Account is Frozen. Only view balance is allowed.", 403);
  }
  if (current.status === "CLOSED") {
    throw new DomainError("Account is Closed. No transactions allowed.", 403);
  }
  if (input.type === "WITHDRAW" && amount > current.balance) {
    throw new DomainError("Insufficient Funds", 400);
  }

  const newBalance =
    input.type === "DEPOSIT"
      ? Math.round((current.balance + amount) * 100) / 100
      : Math.round((current.balance - amount) * 100) / 100;

  if (newBalance < 0) {
    throw new DomainError("Insufficient Funds", 400);
  }

  const now = new Date().toISOString();
  db.accounts[idx] = { ...current, balance: newBalance, updatedAt: now };

  const txn: BankTransaction = {
    id: txnRowId,
    transactionId: txnId,
    accountId: current.id,
    accountNumber: current.accountNumber,
    holderName: current.holderName,
    mobile: current.mobile,
    type: input.type,
    amount,
    balanceAfter: newBalance,
    note,
    createdAt: now,
  };
  db.transactions.unshift(txn);
  writeLocalDb(db);
  return { transaction: txn, balance: newBalance };
}

export async function listTransactions(params: {
  accountId?: string;
  search?: string;
  type?: TransactionType | "ALL";
  page?: number;
  limit?: number;
}): Promise<{
  transactions: BankTransaction[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page ?? 1);
  const limit = params.limit ?? PAGE_SIZE;
  const search = params.search?.trim().toLowerCase() ?? "";
  const typeFilter = params.type && params.type !== "ALL" ? params.type : null;

  if (isSupabaseConfigured()) {
    await ensureSupabaseSeeded();
    let query = getSupabase()
      .from("transactions")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });

    if (params.accountId) query = query.eq("account_id", params.accountId);
    if (typeFilter) query = query.eq("type", typeFilter);
    if (search) {
      query = query.or(
        `transaction_id.ilike.%${search}%,holder_name.ilike.%${search}%,mobile.ilike.%${search}%,account_number.ilike.%${search}%,note.ilike.%${search}%`
      );
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const { data, count, error } = await query.range(from, to);
    if (error) throw new DomainError(error.message, 500);
    const total = count ?? 0;
    return {
      transactions: (data ?? []).map(mapTxnRow),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  const db = readLocalDb();
  let filtered = [...db.transactions];
  if (params.accountId) {
    filtered = filtered.filter((t) => t.accountId === params.accountId);
  }
  if (typeFilter) {
    filtered = filtered.filter((t) => t.type === typeFilter);
  }
  if (search) {
    filtered = filtered.filter(
      (t) =>
        t.transactionId.toLowerCase().includes(search) ||
        t.holderName.toLowerCase().includes(search) ||
        t.mobile.includes(search) ||
        t.accountNumber.toLowerCase().includes(search) ||
        t.note.toLowerCase().includes(search)
    );
  }
  filtered.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const total = filtered.length;
  const start = (page - 1) * limit;
  return {
    transactions: filtered.slice(start, start + limit),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getAdminStats(): Promise<{
  totalAccounts: number;
  activeAccounts: number;
  frozenAccounts: number;
  closedAccounts: number;
  totalDepositsVolume: number;
  totalBalanceHeld: number;
  totalTransactions: number;
}> {
  if (isSupabaseConfigured()) {
    await ensureSupabaseSeeded();
    const [{ data: accs }, { data: depositRows }, { count: txnCount }] =
      await Promise.all([
        getSupabase().from("accounts").select("balance,status"),
        getSupabase().from("transactions").select("amount").eq("type", "DEPOSIT"),
        getSupabase()
          .from("transactions")
          .select("id", { count: "exact", head: true }),
      ]);
    const rows = accs ?? [];
    const deposits = depositRows ?? [];
    return {
      totalAccounts: rows.length,
      activeAccounts: rows.filter((a) => a.status === "ACTIVE").length,
      frozenAccounts: rows.filter((a) => a.status === "FROZEN").length,
      closedAccounts: rows.filter((a) => a.status === "CLOSED").length,
      totalDepositsVolume: deposits.reduce((s, t) => s + Number(t.amount), 0),
      totalBalanceHeld: rows.reduce((s, a) => s + Number(a.balance), 0),
      totalTransactions: txnCount ?? 0,
    };
  }

  const db = readLocalDb();
  return {
    totalAccounts: db.accounts.length,
    activeAccounts: db.accounts.filter((a) => a.status === "ACTIVE").length,
    frozenAccounts: db.accounts.filter((a) => a.status === "FROZEN").length,
    closedAccounts: db.accounts.filter((a) => a.status === "CLOSED").length,
    totalDepositsVolume: db.transactions
      .filter((t) => t.type === "DEPOSIT")
      .reduce((s, t) => s + t.amount, 0),
    totalBalanceHeld: db.accounts.reduce((s, a) => s + a.balance, 0),
    totalTransactions: db.transactions.length,
  };
}
