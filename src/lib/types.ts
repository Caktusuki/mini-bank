export type UserRole = "user" | "admin";

export type AccountStatus = "ACTIVE" | "FROZEN" | "CLOSED";

export type TransactionType = "DEPOSIT" | "WITHDRAW";

export interface UserRecord {
  id: string;
  name: string;
  mobile: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  mobile: string;
  role: UserRole;
}

export interface BankAccount {
  id: string;
  accountNumber: string;
  userId: string;
  holderName: string;
  mobile: string;
  balance: number;
  status: AccountStatus;
  idProofUrl: string | null;
  idProofName: string | null;
  idProofType: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BankTransaction {
  id: string;
  transactionId: string;
  accountId: string;
  accountNumber: string;
  holderName: string;
  mobile: string;
  type: TransactionType;
  amount: number;
  balanceAfter: number;
  note: string;
  createdAt: string;
}

export const PAGE_SIZE = 10;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB strict limit
export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
]);

/**
 * Trap 4: Strict Account Status Flow.
 * - ACTIVE -> FROZEN (admin freeze)
 * - FROZEN -> ACTIVE (admin unfreeze) or CLOSED (close only after freeze)
 * - CLOSED -> terminal (cannot reopen)
 * Jumping directly from ACTIVE to CLOSED is blocked!
 */
export const ALLOWED_STATUS_TRANSITIONS: Record<AccountStatus, AccountStatus[]> = {
  ACTIVE: ["FROZEN"],
  FROZEN: ["ACTIVE", "CLOSED"],
  CLOSED: [],
};

export function validateStatusTransition(
  current: AccountStatus,
  next: AccountStatus
): { ok: true } | { ok: false; message: string } {
  if (current === next) {
    return { ok: false, message: `Account is already ${current}.` };
  }
  const allowed = ALLOWED_STATUS_TRANSITIONS[current];
  if (!allowed.includes(next)) {
    if (current === "ACTIVE" && next === "CLOSED") {
      return {
        ok: false,
        message:
          "Cannot jump status: Account must be FROZEN before it can be CLOSED.",
      };
    }
    if (current === "CLOSED") {
      return {
        ok: false,
        message: "Cannot jump status: CLOSED accounts cannot be reopened or modified.",
      };
    }
    return {
      ok: false,
      message: `Invalid status transition from ${current} to ${next}.`,
    };
  }
  return { ok: true };
}

export function normalizeMobile(input: string): string {
  return input.replace(/\D/g, "").slice(-10);
}

export function isValidMobile(mobile: string): boolean {
  return /^[6-9]\d{9}$/.test(mobile);
}
