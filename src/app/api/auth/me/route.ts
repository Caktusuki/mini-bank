import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { getAccountByUserId, isSupabaseConfigured } from "@/lib/db";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ user: null, account: null });
    }
    const account = await getAccountByUserId(user.id);
    return NextResponse.json({
      user,
      account,
      mode: isSupabaseConfigured() ? "supabase" : "local-json",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
