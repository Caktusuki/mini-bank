"use strict";

import { extractBearerToken, verifyJwt } from "../shared/auth.js";
import { saveIdProofFile } from "../shared/storage.js";
import { DomainError, handleApiError } from "../shared/errors.js";

async function requireUser(req) {
  const token = extractBearerToken(req.headers);
  if (!token) throw new DomainError("Unauthorized: Please log in first.", 401);
  const user = verifyJwt(token);
  if (!user) throw new DomainError("Invalid or expired token.", 401);
  return user;
}

export async function uploadKyc(req) {
  try {
    await requireUser(req);
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return {
        status: 400,
        jsonBody: {
          error: "Please attach a valid ID proof file (PDF or JPG).",
        },
      };
    }

    const saved = await saveIdProofFile(file);
    return { status: 201, jsonBody: saved };
  } catch (err) {
    return handleApiError(err);
  }
}
