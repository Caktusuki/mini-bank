"use strict";

import crypto from "node:crypto";

/**
 * Custom JWT implementation for Azure Functions.
 *
 * Decision: Custom JWT bearer tokens instead of Azure AD B2C / Entra ID.
 * Reasoning: B2C requires provisioning an Azure AD tenant, B2C resource,
 * user flows, and app registrations — heavy infrastructure and ongoing cost
 * for a mini-bank demo. Custom JWT keeps auth entirely inside the Function
 * App: a login function issues a signed JWT, and middleware validates it on
 * every other function. No separate identity tenant, no extra billing,
 * straightforward to test locally and against real Functions.
 */

function getSecret() {
  return (
    process.env.AUTH_SECRET ||
    "mini-bank-dev-secret-change-in-production-2026"
  );
}

function base64UrlEncode(obj) {
  return Buffer.from(JSON.stringify(obj)).toString("base64url");
}

function base64UrlDecode(str) {
  return JSON.parse(Buffer.from(str, "base64url").toString("utf8"));
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function signJwt(user, ttlMs = 1000 * 60 * 60 * 24 * 7) {
  const header = base64UrlEncode({ alg: "HS256", typ: "JWT" });
  const payload = base64UrlEncode({
    sub: user.id,
    name: user.name,
    mobile: user.mobile,
    role: user.role,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + ttlMs / 1000,
  });
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(`${header}.${payload}`)
    .digest("base64url");
  return `${header}.${payload}.${sig}`;
}

export function verifyJwt(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(`${header}.${payload}`)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const decoded = base64UrlDecode(payload);
    if (!decoded.exp || Date.now() > decoded.exp * 1000) return null;
    return {
      id: decoded.sub,
      name: decoded.name,
      mobile: decoded.mobile,
      role: decoded.role,
    };
  } catch {
    return null;
  }
}

export function extractBearerToken(headers) {
  const auth = headers.get("authorization") || headers.get("Authorization");
  if (!auth) return null;
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

export const ALLOWED_STATUS_TRANSITIONS = {
  ACTIVE: ["FROZEN"],
  FROZEN: ["ACTIVE", "CLOSED"],
  CLOSED: [],
};

export function validateStatusTransition(current, next) {
  if (current === next) {
    return { ok: false, message: `Account is already ${current}.` };
  }
  const allowed = ALLOWED_STATUS_TRANSITIONS[current];
  if (!allowed.includes(next)) {
    if (current === "ACTIVE" && next === "CLOSED") {
      return {
        ok: false,
        message:
          "Cannot jump status: Account must be FROZEN before it can be CLOSED.",
      };
    }
    if (current === "CLOSED") {
      return {
        ok: false,
        message: "Cannot jump status: CLOSED accounts cannot be reopened or modified.",
      };
    }
    return { ok: false, message: `Invalid status transition from ${current} to ${next}.` };
  }
  return { ok: true };
}
