"use strict";

import { extractBearerToken, verifyJwt } from "../shared/auth.js";
import { listAccounts } from "../shared/cosmos.js";
import { DomainError, handleApiError } from "../shared/errors.js";

async function requireUser(req) {
  const token = extractBearerToken(req.headers);
  if (!token) throw new DomainError("Unauthorized: Please log in first.", 401);
  const user = verifyJwt(token);
  if (!user) throw new DomainError("Invalid or expired token.", 401);
  return user;
}

export async function accountsList(req) {
  try {
    const user = await requireUser(req);
    const url = new URL(req.url);
    const page = Math.max(1, Number(url.searchParams.get("page") ?? "1"));
    const limit = Math.min(
      50,
      Math.max(1, Number(url.searchParams.get("limit") ?? "10"))
    );
    const search = url.searchParams.get("search") ?? "";
    const status = url.searchParams.get("status") ?? "ALL";

    const result = await listAccounts({
      userId: user.role === "admin" ? undefined : user.id,
      search,
      status,
      page,
      limit,
    });

    return { status: 200, jsonBody: result };
  } catch (err) {
    return handleApiError(err);
  }
}
