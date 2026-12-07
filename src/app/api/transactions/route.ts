import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/api-utils";
import {
  DomainError,
  createTransaction,
  getAccountByUserId,
  listTransactions,
} from "@/lib/db";
import type { TransactionType } from "@/lib/types";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = request.nextUrl;
    const page = Number(searchParams.get("page") ?? "1");
    const limit = Number(searchParams.get("limit") ?? "10");
    const search = searchParams.get("search") ?? "";
    const type = (searchParams.get("type") ?? "ALL") as TransactionType | "ALL";
    const requestedAccountId = searchParams.get("accountId") ?? undefined;

    let scopedAccountId = requestedAccountId;
    if (user.role !== "admin") {
      const ownAccount = await getAccountByUserId(user.id);
      if (!ownAccount) {
        return NextResponse.json({
          transactions: [],
          total: 0,
          page: 1,
          totalPages: 1,
        });
      }
      scopedAccountId = ownAccount.id;
    }

    const result = await listTransactions({
      accountId: scopedAccountId,
      search,
      type,
      page: Number.isFinite(page) && page > 0 ? page : 1,
      limit: Number.isFinite(limit) && limit > 0 ? Math.min(limit, 50) : 10,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    const body = (await request.json()) as {
      accountId?: string;
      type?: TransactionType;
      amount?: number;
      note?: string;
    };

    if (body.type !== "DEPOSIT" && body.type !== "WITHDRAW") {
      throw new DomainError(
        "Transaction type must be DEPOSIT or WITHDRAW.",
        400
      );
    }

    let accountId = body.accountId;
    if (!accountId) {
      const own = await getAccountByUserId(user.id);
      if (!own) {
        throw new DomainError(
          "No bank account found. Create your account first.",
          404
        );
      }
      accountId = own.id;
    }

    const result = await createTransaction({
      accountId,
      actorRole: user.role,
      actorUserId: user.id,
      type: body.type,
      amount: Number(body.amount),
      note: body.note,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
