"use strict";

import { extractBearerToken, verifyJwt } from "../shared/auth.js";
import { getAccountByUserId } from "../shared/cosmos.js";
import { handleApiError } from "../shared/errors.js";

export async function authMe(req) {
  try {
    const token = extractBearerToken(req.headers);
    if (!token) {
      return {
        status: 200,
        jsonBody: { user: null, account: null, mode: "azure-blob" },
      };
    }

    const user = verifyJwt(token);
    if (!user) {
      return {
        status: 401,
        jsonBody: { error: "Invalid or expired token." },
      };
    }

    const account = await getAccountByUserId(user.id);
    return {
      status: 200,
      jsonBody: {
        user,
        account,
        mode: "azure-blob",
      },
    };
  } catch (err) {
    return handleApiError(err);
  }
}
