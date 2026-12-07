"use strict";

import { extractBearerToken, verifyJwt } from "../shared/auth.js";
import { listAccounts } from "../shared/cosmos.js";
import { handleApiError } from "../shared/errors.js";

async function requireUser(req) {
  const token = extractBearerToken(req.headers);
  if (!token) throw new Error("Unauthorized: Please log in first.");
  const user = verifyJwt(token);
  if (!user) throw new Error("Invalid or expired token.");
  return user;
}

export async function accountsList(req) {
  try {
    const user = await requireUser(req);
    const url = new URL(req.url);
    const page = Math.max(1, Number(url.searchParams.get("page") ?? "1"));
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") ?? "10")));
    const search = url.searchParams.get("search") ?? "";
    const status = url.searchParams.get("status") ?? "ALL";

    const result = await listAccounts({
      userId: user.role === "admin" ? undefined : user.id,
      search,
      status,
      page,
      limit,
    });

    return { status: 200, json: result };
  } catch (err) {
    return handleApiError(err);
  }
}
