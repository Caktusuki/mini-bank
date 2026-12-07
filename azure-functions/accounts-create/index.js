"use strict";

import crypto from "node:crypto";
import { extractBearerToken, verifyJwt } from "../shared/auth.js";
import {
  findAccountByMobile,
  createAccount,
  createTransaction,
} from "../shared/cosmos.js";
import { DomainError, handleApiError } from "../shared/errors.js";

async function requireUser(req) {
  const token = extractBearerToken(req.headers);
  if (!token) throw new DomainError("Unauthorized: Please log in first.", 401);
  const user = verifyJwt(token);
  if (!user) throw new DomainError("Invalid or expired token.", 401);
  return user;
}

export async function accountsCreate(req) {
  try {
    const user = await requireUser(req);
    const body = await req.json();
    const holderName = (body.holderName || user.name).trim();
    const mobile = (body.mobile || user.mobile || "")
      .replace(/\D/g, "")
      .slice(-10);
    const initialDeposit = Number(body.initialDeposit ?? 0);

    if (!/^[6-9]\d{9}$/.test(mobile)) {
      throw new DomainError("Please enter a valid 10-digit mobile number.", 400);
    }
    if (holderName.length < 2) {
      throw new DomainError(
        "Account holder name must be at least 2 characters.",
        400
      );
    }
    if (!Number.isFinite(initialDeposit) || initialDeposit < 0) {
      throw new DomainError("Initial deposit cannot be negative.", 400);
    }

    const dup = await findAccountByMobile(mobile);
    if (dup) {
      throw new DomainError(
        "Duplicate blocked: Only 1 bank account is allowed per mobile number.",
        409
      );
    }

    const now = new Date().toISOString();
    const accountId = `acc-${crypto.randomUUID().slice(0, 8)}`;
    const accountNumber = `BANK-${Math.floor(200000 + Math.random() * 799999)}`;

    const account = await createAccount({
      id: accountId,
      accountNumber,
      userId: user.id,
      holderName,
      mobile,
      balance: Math.round(initialDeposit * 100) / 100,
      status: "ACTIVE",
      idProofUrl: body.idProofUrl ?? null,
      idProofName: body.idProofName ?? null,
      idProofType: body.idProofType ?? null,
      createdAt: now,
      updatedAt: now,
    });

    if (initialDeposit > 0) {
      await createTransaction({
        id: `txn-${crypto.randomUUID().slice(0, 8)}`,
        transactionId: `TXN-${now.slice(0, 10).replace(/-/g, "")}-${crypto
          .randomBytes(3)
          .toString("hex")
          .toUpperCase()}`,
        accountId: account.id,
        accountNumber: account.accountNumber,
        holderName: account.holderName,
        mobile: account.mobile,
        type: "DEPOSIT",
        amount: account.balance,
        balanceAfter: account.balance,
        note: "Opening Deposit",
        createdAt: now,
      });
    }

    return { status: 201, jsonBody: { account } };
  } catch (err) {
    return handleApiError(err);
  }
}
