import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAdmin } from "@/lib/api-utils";
import { getAdminStats, listAccounts, listTransactions } from "@/lib/db";
import type { AccountStatus, TransactionType } from "@/lib/types";

export async function GET(request: NextRequest) {
  try {
    // Trap 3: Role Check -> returns 403 "Access Denied" for normal users
    await requireAdmin();

    const { searchParams } = request.nextUrl;
    const accPage = Number(searchParams.get("accPage") ?? "1");
    const accSearch = searchParams.get("accSearch") ?? "";
    const accStatus = (searchParams.get("accStatus") ?? "ALL") as
      | AccountStatus
      | "ALL";

    const txnPage = Number(searchParams.get("txnPage") ?? "1");
    const txnSearch = searchParams.get("txnSearch") ?? "";
    const txnType = (searchParams.get("txnType") ?? "ALL") as
      | TransactionType
      | "ALL";

    const [stats, accountsData, transactionsData] = await Promise.all([
      getAdminStats(),
      listAccounts({
        search: accSearch,
        status: accStatus,
        page: Number.isFinite(accPage) && accPage > 0 ? accPage : 1,
        limit: 10,
      }),
      listTransactions({
        search: txnSearch,
        type: txnType,
        page: Number.isFinite(txnPage) && txnPage > 0 ? txnPage : 1,
        limit: 10,
      }),
    ]);

    return NextResponse.json({
      stats,
      accountsData,
      transactionsData,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
