import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { createUser } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      mobile?: string;
      password?: string;
    };
    const name = (body.name ?? "").trim();
    const mobile = body.mobile ?? "";
    const password = body.password ?? "";

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Full name must be at least 2 characters." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const created = await createUser({
      name,
      mobile,
      passwordHash: hashPassword(password),
    });

    const sessionUser = {
      id: created.id,
      name: created.name,
      mobile: created.mobile,
      role: created.role,
    };
    const token = signSessionToken(sessionUser);

    const response = NextResponse.json({ user: sessionUser }, { status: 201 });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
