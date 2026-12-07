"use strict";

import { extractBearerToken, verifyJwt } from "../shared/auth.js";
import { getAdminStats } from "../shared/cosmos.js";
import { handleApiError } from "../shared/errors.js";
import { DomainError } from "../shared/errors.js";

export async function adminOverview(req) {
  try {
    const token = extractBearerToken(req.headers);
    if (!token) throw new DomainError("Unauthorized: Please log in first.", 401);
    const user = verifyJwt(token);
    if (!user) throw new DomainError("Invalid or expired token.", 401);
    if (user.role !== "admin") throw new DomainError("Access Denied", 403);

    const stats = await getAdminStats();

    return { status: 200, json: { stats } };
  } catch (err) {
    return handleApiError(err);
  }
}
