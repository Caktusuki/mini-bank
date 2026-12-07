import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/api-utils";
import { createAccount, listAccounts } from "@/lib/db";
import type { AccountStatus } from "@/lib/types";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = request.nextUrl;
    const page = Number(searchParams.get("page") ?? "1");
    const limit = Number(searchParams.get("limit") ?? "10");
    const search = searchParams.get("search") ?? "";
    const status = (searchParams.get("status") ?? "ALL") as AccountStatus | "ALL";

    const result = await listAccounts({
      userId: user.role === "admin" ? undefined : user.id,
      search,
      status,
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
      holderName?: string;
      mobile?: string;
      initialDeposit?: number;
      idProofUrl?: string | null;
      idProofName?: string | null;
      idProofType?: string | null;
    };

    const account = await createAccount({
      userId: user.id,
      holderName: body.holderName ?? user.name,
      mobile: body.mobile ?? user.mobile,
      initialDeposit: body.initialDeposit ?? 0,
      idProofUrl: body.idProofUrl ?? null,
      idProofName: body.idProofName ?? null,
      idProofType: body.idProofType ?? null,
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
