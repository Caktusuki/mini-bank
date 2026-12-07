"use strict";

import crypto from "node:crypto";
import { CosmosClient } from "@azure/cosmos";
import { DomainError } from "./errors.js";

/**
 * Cosmos DB (SQL API) data layer for VaultLite Azure Functions.
 *
 * Containers:
 *   users         - id = mobile,        partitionKey = /mobile
 *   accounts      - id = accountNumber, partitionKey = /mobile
 *   transactions  - id = txnId,         partitionKey = /accountId
 *
 * Unique mobile/account enforcement is done at the application level
 * (pre-insert check + ETag optimistic concurrency), since Cosmos unique
 * keys must include the partition key and would not fit a cross-partition
 * uniqueness requirement for "one account per mobile".
 */

let cosmosClient = null;
let database = null;
let containers = null;

function getClient() {
  if (!cosmosClient) {
    const endpoint = process.env.COSMOS_DB_ENDPOINT;
    const key = process.env.COSMOS_DB_KEY;
    if (!endpoint || !key) {
      throw new Error(
        "COSMOS_DB_ENDPOINT and COSMOS_DB_KEY must be set in local.settings.json / Function App settings."
      );
    }
    cosmosClient = new CosmosClient({ endpoint, key });
  }
  return cosmosClient;
}

async function getDatabase() {
  if (!database) {
    const dbName = process.env.COSMOS_DB_DATABASE || "vaultlite";
    const { database: db } = await getClient().databases.createIfNotExists({
      id: dbName,
    });
    database = db;
  }
  return database;
}

async function getContainers() {
  if (!containers) {
    const db = await getDatabase();
    const throughput = 400;

    const { container: users } = await db.containers.createIfNotExists(
      {
        id: "users",
        partitionKey: { paths: ["/mobile"], kind: "Hash" },
      },
      { offerThroughput: throughput }
    );

    const { container: accounts } = await db.containers.createIfNotExists(
      {
        id: "accounts",
        partitionKey: { paths: ["/mobile"], kind: "Hash" },
      },
      { offerThroughput: throughput }
    );

    const { container: transactions } = await db.containers.createIfNotExists(
      {
        id: "transactions",
        partitionKey: { paths: ["/accountId"], kind: "Hash" },
      },
      { offerThroughput: throughput }
    );

    containers = { users, accounts, transactions };
  }
  return containers;
}

export async function getUsersContainer() {
  const { users } = await getContainers();
  return users;
}

export async function getAccountsContainer() {
  const { accounts } = await getContainers();
  return accounts;
}

export async function getTransactionsContainer() {
  const { transactions } = await getContainers();
  return transactions;
}

/* ---------- Users ---------- */

export async function findUserByMobile(mobile) {
  const container = await getUsersContainer();
  const { resources } = await container.items
    .query({
      query: "SELECT * FROM c WHERE c.mobile = @mobile",
      parameters: [{ name: "@mobile", value: mobile }],
    })
    .fetchAll();
  return resources[0] || null;
}

export async function createUser(user) {
  const container = await getUsersContainer();
  const { resource } = await container.items.create(user, {
    enableContentResponseOnWrite: true,
  });
  return resource;
}

/* ---------- Accounts ---------- */

export async function findAccountByMobile(mobile) {
  const container = await getAccountsContainer();
  const { resources } = await container.items
    .query({
      query: "SELECT * FROM c WHERE c.mobile = @mobile",
      parameters: [{ name: "@mobile", value: mobile }],
    })
    .fetchAll();
  return resources[0] || null;
}

export async function getAccountById(accountNumber) {
  const container = await getAccountsContainer();
  const { resources } = await container.items
    .query({
      query: "SELECT * FROM c WHERE c.id = @id",
      parameters: [{ name: "@id", value: accountNumber }],
    })
    .fetchAll();
  return resources[0] || null;
}

export async function getAccountByMobileAndPartition(mobile, accountNumber) {
  const container = await getAccountsContainer();
  const { resource } = await container.item(accountNumber, mobile).read();
  return resource;
}

export async function createAccount(account) {
  const container = await getAccountsContainer();
  const { resource } = await container.items.create(account, {
    enableContentResponseOnWrite: true,
  });
  return resource;
}

export async function replaceAccount(accountNumber, mobile, updated, etag) {
  const container = await getAccountsContainer();
  const options = {
    enableContentResponseOnWrite: true,
  };
  if (etag) {
    options.accessCondition = { type: "IfMatch", condition: etag };
  }
  const { resource } = await container.item(accountNumber, mobile).replace(updated, options);
  return resource;
}

export async function deleteAccount(accountNumber, mobile) {
  const container = await getAccountsContainer();
  await container.item(accountNumber, mobile).delete();
}

/* ---------- Transactions ---------- */

export async function listTransactions({ accountId, search, type, page, limit }) {
  const container = await getTransactionsContainer();

  const conditions = [];
  const parameters = [];

  if (accountId) {
    conditions.push("c.accountId = @accountId");
    parameters.push({ name: "@accountId", value: accountId });
  }
  if (type && type !== "ALL") {
    conditions.push("c.type = @type");
    parameters.push({ name: "@type", value: type });
  }
  if (search) {
    conditions.push(
      "CONTAINS(LOWER(c.transactionId), @search) OR CONTAINS(LOWER(c.holderName), @search) OR CONTAINS(LOWER(c.mobile), @search) OR CONTAINS(LOWER(c.accountNumber), @search) OR CONTAINS(LOWER(c.note), @search)"
    );
    parameters.push({ name: "@search", value: search.toLowerCase() });
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const countQuery = {
    query: `SELECT VALUE COUNT(1) FROM c ${whereClause}`,
    parameters,
  };
  const { resources: countResources } = await container.items.query(countQuery).fetchAll();
  const total = countResources[0];

  const query = {
    query: `SELECT * FROM c ${whereClause} ORDER BY c.createdAt DESC OFFSET @offset LIMIT @limit`,
    parameters: [
      ...parameters,
      { name: "@offset", value: (page - 1) * limit },
      { name: "@limit", value: limit },
    ],
  };
  const { resources } = await container.items.query(query).fetchAll();

  return { transactions: resources, total, page, limit };
}

export async function createTransaction(transaction) {
  const container = await getTransactionsContainer();
  const { resource } = await container.items.create(transaction, {
    enableContentResponseOnWrite: true,
  });
  return resource;
}

/* ---------- Transaction with optimistic concurrency (ETag) ---------- */

/**
 * performTransaction applies a deposit or withdrawal to an account using
 * ETag-based optimistic concurrency:
 *   1. Read the account (captures its _etag).
 *   2. Validate balance/frozen/closed rules.
 *   3. Compute the new balance.
 *   4. Replace the account with accessCondition = IfMatchEtag(original._etag).
 *   5. If preconditions failed (412), another writer changed the account -> retry from step 1.
 *   6. Insert the transaction record.
 *
 * Returns { transaction, balance }.
 */
export async function performTransaction({
  accountNumber,
  type,
  amount,
  note,
  actorRole,
  actorUserId,
  maxRetries = 5,
}) {
  const accounts = await getAccountsContainer();

  let lastError = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const found = await getAccountById(accountNumber);
    if (!found) {
      throw new DomainError("Bank account not found.", 404);
    }
    const mobile = found.mobile;

    if (actorRole !== "admin" && found.userId !== actorUserId) {
      throw new DomainError(
        "Access Denied: You can only transact on your own account.",
        403
      );
    }

    if (found.status === "FROZEN") {
      throw new DomainError(
        "Account is Frozen. Only view balance is allowed.",
        403
      );
    }
    if (found.status === "CLOSED") {
      throw new DomainError("Account is Closed. No transactions allowed.", 403);
    }

    const numericAmount = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      throw new DomainError("Transaction amount must be greater than 0.", 400);
    }

    if (type === "WITHDRAW" && numericAmount > found.balance) {
      throw new DomainError("Insufficient Funds", 400);
    }

    const newBalance =
      type === "DEPOSIT"
        ? Math.round((found.balance + numericAmount) * 100) / 100
        : Math.round((found.balance - numericAmount) * 100) / 100;

    if (newBalance < 0) {
      throw new DomainError("Insufficient Funds", 400);
    }

    const now = new Date().toISOString();
    const updated = {
      ...found,
      balance: newBalance,
      updatedAt: now,
    };

    try {
      await accounts.item(
        found.id,
        mobile
      ).replace(updated, {
        accessCondition: {
          type: "IfMatch",
          condition: found._etag,
        },
        enableContentResponseOnWrite: true,
      });

      const txn = {
        id: `txn-${crypto.randomUUID().slice(0, 8)}`,
        transactionId: `TXN-${now.slice(0, 10).replace(/-/g, "")}-${crypto
          .randomBytes(3)
          .toString("hex")
          .toUpperCase()}`,
        accountId: found.id,
        accountNumber: found.accountNumber,
        holderName: found.holderName,
        mobile: found.mobile,
        type,
        amount: numericAmount,
        balanceAfter: newBalance,
        note:
          (note ?? "").trim() ||
          (type === "DEPOSIT" ? "Cash Deposit" : "Withdrawal"),
        createdAt: now,
      };

      const txns = await getTransactionsContainer();
      await txns.items.create(txn, { enableContentResponseOnWrite: true });

      return { transaction: txn, balance: newBalance };
    } catch (err) {
      lastError = err;
      if (err.statusCode === 412 || /precondition/i.test(err.message || "")) {
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error("Transaction failed after retries due to concurrent updates.");
}

/* ---------- Admin stats ---------- */

export async function getAdminStats() {
  const accountsContainer = await getAccountsContainer();
  const transactionsContainer = await getTransactionsContainer();

  const { resources: accounts } = await accountsContainer.items.readAll().fetchAll();
  const { resources: deposits } = await transactionsContainer.items
    .query({
      query: "SELECT c.amount FROM c WHERE c.type = @type",
      parameters: [{ name: "@type", value: "DEPOSIT" }],
    })
    .fetchAll();
  const { resources: allTxns } = await transactionsContainer.items
    .readAll()
    .fetchAll();

  return {
    totalAccounts: accounts.length,
    activeAccounts: accounts.filter((a) => a.status === "ACTIVE").length,
    frozenAccounts: accounts.filter((a) => a.status === "FROZEN").length,
    closedAccounts: accounts.filter((a) => a.status === "CLOSED").length,
    totalDepositsVolume: deposits.reduce((s, t) => s + Number(t.amount), 0),
    totalBalanceHeld: accounts.reduce((s, a) => s + Number(a.balance), 0),
    totalTransactions: allTxns.length,
  };
}

export async function listAccounts({ userId, search, status, page, limit }) {
  const container = await getAccountsContainer();

  const conditions = [];
  const parameters = [];

  if (userId) {
    conditions.push("c.userId = @userId");
    parameters.push({ name: "@userId", value: userId });
  }
  if (status && status !== "ALL") {
    conditions.push("c.status = @status");
    parameters.push({ name: "@status", value: status });
  }
  if (search) {
    conditions.push(
      "CONTAINS(LOWER(c.holderName), @search) OR CONTAINS(LOWER(c.mobile), @search) OR CONTAINS(LOWER(c.accountNumber), @search)"
    );
    parameters.push({ name: "@search", value: search.toLowerCase() });
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const countQuery = {
    query: `SELECT VALUE COUNT(1) FROM c ${whereClause}`,
    parameters,
  };
  const { resources: countResources } = await container.items.query(countQuery).fetchAll();
  const total = countResources[0];

  const query = {
    query: `SELECT * FROM c ${whereClause} ORDER BY c.createdAt DESC OFFSET @offset LIMIT @limit`,
    parameters: [
      ...parameters,
      { name: "@offset", value: (page - 1) * limit },
      { name: "@limit", value: limit },
    ],
  };
  const { resources } = await container.items.query(query).fetchAll();

  return { accounts: resources, total, page, limit };
}

export async function getAccountByUserId(userId) {
  const container = await getAccountsContainer();
  const { resources } = await container.items
    .query({
      query: "SELECT * FROM c WHERE c.userId = @userId",
      parameters: [{ name: "@userId", value: userId }],
    })
    .fetchAll();
  return resources[0] || null;
}

export { getClient };
