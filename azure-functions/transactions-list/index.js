"use strict";

import { extractBearerToken, verifyJwt } from "../shared/auth.js";
import {
  getAccountByUserId,
  listTransactions,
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

export async function transactionsList(req) {
  try {
    const user = await requireUser(req);
    const url = new URL(req.url);
    const page = Math.max(1, Number(url.searchParams.get("page") ?? "1"));
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") ?? "10")));
    const search = url.searchParams.get("search") ?? "";
    const type = url.searchParams.get("type") ?? "ALL";
    const requestedAccountId = url.searchParams.get("accountId") ?? undefined;

    let scopedAccountId = requestedAccountId;
    if (user.role !== "admin") {
      const ownAccount = await getAccountByUserId(user.id);
      if (!ownAccount) {
        return {
          status: 200,
          json: { transactions: [], total: 0, page: 1, totalPages: 1 },
        };
      }
      scopedAccountId = ownAccount.id;
    }

    const result = await listTransactions({
      accountId: scopedAccountId,
      search,
      type,
      page,
      limit,
    });

    return { status: 200, json: result };
  } catch (err) {
    return handleApiError(err);
  }
}
