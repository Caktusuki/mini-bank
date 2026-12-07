"use strict";

import { extractBearerToken, verifyJwt } from "../shared/auth.js";
import {
  validateStatusTransition,
} from "../shared/auth.js";
import {
  getAccountById,
  replaceAccount,
  deleteAccount,
} from "../shared/cosmos.js";
import { handleApiError } from "../shared/errors.js";
import { DomainError } from "../shared/errors.js";

async function requireUser(req) {
  const token = extractBearerToken(req.headers);
  if (!token) throw new DomainError("Unauthorized: Please log in first.", 401);
  const user = verifyJwt(token);
  if (!user) throw new DomainError("Invalid or expired token.", 401);
  return user;
}

export async function accountsDetail(req) {
  try {
    const user = await requireUser(req);
    const { id } = req.routeParams || {};
    const method = req.method.toUpperCase();

    if (method === "GET") {
      const account = await getAccountById(id);
      if (!account) {
        throw new DomainError("Account not found.", 404);
      }
      if (user.role !== "admin" && account.userId !== user.id) {
        throw new DomainError("Access Denied", 403);
      }
      return { status: 200, json: { account } };
    }

    if (method === "PATCH") {
      const existing = await getAccountById(id);
      if (!existing) {
        throw new DomainError("Account not found.", 404);
      }
      if (user.role !== "admin" && existing.userId !== user.id) {
        throw new DomainError("Access Denied: You can only edit your own account.", 403);
      }

      const body = await req.json();
      let nextStatus = existing.status;

      if (body.status !== undefined) {
        if (user.role !== "admin") {
          throw new DomainError("Access Denied: Only Admin can change account status.", 403);
        }
        const transition = validateStatusTransition(existing.status, body.status);
        if (!transition.ok) {
          throw new DomainError(transition.message, 400);
        }
        nextStatus = body.status;
      }

      const nextHolderName =
        body.holderName !== undefined ? body.holderName.trim() : existing.holder_name;
      if (nextHolderName.length < 2) {
        throw new DomainError("Account holder name must be at least 2 characters.", 400);
      }

      const now = new Date().toISOString();
      const updated = {
        ...existing,
        holder_name: nextHolderName,
        status: nextStatus,
        id_proof_url:
          body.idProofUrl !== undefined ? body.idProofUrl : existing.id_proof_url,
        id_proof_name:
          body.idProofName !== undefined ? body.idProofName : existing.id_proof_name,
        id_proof_type:
          body.idProofType !== undefined ? body.idProofType : existing.id_proof_type,
        updated_at: now,
      };

      // ETag optimistic concurrency
      const replaced = await replaceAccount(
        existing.id,
        existing.mobile,
        updated,
        existing._etag
      );
      return { status: 200, json: { account: replaced } };
    }

    if (method === "DELETE") {
      const existing = await getAccountById(id);
      if (!existing) {
        throw new DomainError("Account not found.", 404);
      }
      if (user.role !== "admin" && existing.userId !== user.id) {
        throw new DomainError("Access Denied", 403);
      }
      if (existing.balance > 0) {
        throw new DomainError(
          "Cannot delete account with non-zero balance. Withdraw remaining funds first.",
          400
        );
      }

      await deleteAccount(existing.id, existing.mobile);
      return { status: 200, json: { ok: true } };
    }

    return { status: 405, json: { error: "Method not allowed." } };
  } catch (err) {
    return handleApiError(err);
  }
}
