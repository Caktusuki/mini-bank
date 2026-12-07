import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/api-utils";
import {
  DomainError,
  deleteAccount,
  getAccountById,
  updateAccount,
} from "@/lib/db";
import type { AccountStatus } from "@/lib/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const account = await getAccountById(id);
    if (!account) {
      throw new DomainError("Account not found.", 404);
    }
    if (user.role !== "admin" && account.userId !== user.id) {
      throw new DomainError("Access Denied", 403);
    }
    return NextResponse.json({ account });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const body = (await request.json()) as {
      holderName?: string;
      status?: AccountStatus;
      idProofUrl?: string | null;
      idProofName?: string | null;
      idProofType?: string | null;
    };

    const updated = await updateAccount({
      id,
      actorRole: user.role,
      actorUserId: user.id,
      holderName: body.holderName,
      status: body.status,
      idProofUrl: body.idProofUrl,
      idProofName: body.idProofName,
      idProofType: body.idProofType,
    });

    return NextResponse.json({ account: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    await deleteAccount({
      id,
      actorRole: user.role,
      actorUserId: user.id,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
