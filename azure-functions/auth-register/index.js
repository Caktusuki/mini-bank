"use strict";

import { createUser } from "../shared/cosmos.js";
import { signJwt, hashPassword } from "../shared/auth.js";
import { handleApiError } from "../shared/errors.js";

export async function authRegister(req) {
  try {
    const body = await req.json();
    const name = (body.name || "").trim();
    const mobile = (body.mobile || "").replace(/\D/g, "").slice(-10);
    const password = body.password || "";

    if (name.length < 2) {
      return {
        status: 400,
        jsonBody: { error: "Full name must be at least 2 characters." },
      };
    }
    if (password.length < 6) {
      return {
        status: 400,
        jsonBody: { error: "Password must be at least 6 characters." },
      };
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
    const token = signJwt(sessionUser);

    return { status: 201, jsonBody: { user: sessionUser, token } };
  } catch (err) {
    return handleApiError(err);
  }
}
