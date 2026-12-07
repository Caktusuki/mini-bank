import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { findUserByMobile } from "@/lib/db";
import { normalizeMobile } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      mobile?: string;
      password?: string;
    };
    const mobile = normalizeMobile(body.mobile ?? "");
    const password = body.password ?? "";

    if (!mobile || !password) {
      return NextResponse.json(
        { error: "Mobile number and password are required." },
        { status: 400 }
      );
    }

    const user = await findUserByMobile(mobile);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid mobile number or password." },
        { status: 401 }
      );
    }

    const sessionUser = {
      id: user.id,
      name: user.name,
      mobile: user.mobile,
      role: user.role,
    };
    const token = signSessionToken(sessionUser);

    const response = NextResponse.json({ user: sessionUser });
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
