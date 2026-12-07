import { NextResponse } from "next/server";
import { getSessionUser } from "./auth";
import { DomainError } from "./db";
import type { SessionUser } from "./types";

export function handleApiError(err: unknown) {
  if (err instanceof DomainError) {
    return NextResponse.json({ error: err.message }, { status: err.statusCode });
  }
  const message =
    err instanceof Error ? err.message : "Unexpected internal server error.";
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function requireAuth(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new DomainError("Unauthorized: Please log in first.", 401);
  }
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireAuth();
  if (user.role !== "admin") {
    throw new DomainError("Access Denied", 403);
  }
  return user;
}
