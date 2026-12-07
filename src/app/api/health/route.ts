import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/db";

export async function GET() {
  return NextResponse.json({
    ok: true,
    backend: isSupabaseConfigured() ? "supabase" : "local-json",
    timestamp: new Date().toISOString(),
  });
}
