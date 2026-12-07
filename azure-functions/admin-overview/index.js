"use strict";

import { extractBearerToken, verifyJwt } from "../shared/auth.js";
import {
  getAdminStats,
  listAccounts,
  listTransactions,
} from "../shared/cosmos.js";
import { DomainError, handleApiError } from "../shared/errors.js";

export async function adminOverview(req) {
  try {
    const token = extractBearerToken(req.headers);
    if (!token) {
      throw new DomainError("Unauthorized: Please log in first.", 401);
    }
    const user = verifyJwt(token);
    if (!user) throw new DomainError("Invalid or expired token.", 401);
    if (user.role !== "admin") throw new DomainError("Access Denied", 403);

    const url = new URL(req.url);
    const accPage = Math.max(1, Number(url.searchParams.get("accPage") ?? "1"));
    const accSearch = url.searchParams.get("accSearch") ?? "";
    const accStatus = url.searchParams.get("accStatus") ?? "ALL";

    const txnPage = Math.max(1, Number(url.searchParams.get("txnPage") ?? "1"));
    const txnSearch = url.searchParams.get("txnSearch") ?? "";
    const txnType = url.searchParams.get("txnType") ?? "ALL";

    const [stats, accountsData, transactionsData] = await Promise.all([
      getAdminStats(),
      listAccounts({
        search: accSearch,
        status: accStatus,
        page: accPage,
        limit: 10,
      }),
      listTransactions({
        search: txnSearch,
        type: txnType,
        page: txnPage,
        limit: 10,
      }),
    ]);

    return {
      status: 200,
      jsonBody: {
        stats,
        accountsData,
        transactionsData,
      },
    };
  } catch (err) {
    return handleApiError(err);
  }
}
