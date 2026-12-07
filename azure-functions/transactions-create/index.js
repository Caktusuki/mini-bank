"use strict";

import { extractBearerToken, verifyJwt } from "../shared/auth.js";
import {
  getAccountByUserId,
  performTransaction,
} from "../shared/cosmos.js";
import { handleApiError } from "../shared/errors.js";
import { DomainError } from "../shared/errors.js";

async function requireUser(req) {
  const token = extractBearerToken(req.headers);
  if (!token) throw new DomainError("Unauthorized: Please log in first.", 401);
  const user = verifyJwt(token);
  if (!user) throw new DomainError("Invalid or expired token.", 401);
  return user;
}

export async function transactionsCreate(req) {
  try {
    const user = await requireUser(req);
    const body = await req.json();
    const type = body.type;
    const amount = Number(body.amount);
    const note = body.note;
    const accountId = body.accountId;

    if (type !== "DEPOSIT" && type !== "WITHDRAW") {
      throw new DomainError("Transaction type must be DEPOSIT or WITHDRAW.", 400);
    }

    let scopedAccountId = accountId;
    if (!scopedAccountId) {
      const own = await getAccountByUserId(user.id);
      if (!own) {
        throw new DomainError(
          "No bank account found. Create your account first.",
          404
        );
      }
      scopedAccountId = own.id;
    }

    const result = await performTransaction({
      accountNumber: scopedAccountId,
      type,
      amount,
      note,
      actorRole: user.role,
      actorUserId: user.id,
    });

    return { status: 201, json: result };
  } catch (err) {
    return handleApiError(err);
  }
}
