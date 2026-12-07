"use strict";

import { findUserByMobile } from "../shared/cosmos.js";
import { verifyPassword, signJwt } from "../shared/auth.js";
import { handleApiError } from "../shared/errors.js";

/**
 * POST /api/auth/login
 * Validates mobile + password, issues a JWT bearer token.
 * Replaces HMAC-signed httpOnly cookie auth with stateless JWT.
 */
export async function authLogin(req) {
  try {
    const body = await req.json();
    const mobile = (body.mobile || "").replace(/\D/g, "").slice(-10);
    const password = body.password || "";

    if (!mobile || !password) {
      return { status: 400, json: { error: "Mobile number and password are required." } };
    }

    const user = await findUserByMobile(mobile);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return { status: 401, json: { error: "Invalid mobile number or password." } };
    }

    const sessionUser = {
      id: user.id,
      name: user.name,
      mobile: user.mobile,
      role: user.role,
    };
    const token = signJwt(sessionUser);

    return {
      status: 200,
      json: { user: sessionUser, token },
    };
  } catch (err) {
    return handleApiError(err);
  }
}
