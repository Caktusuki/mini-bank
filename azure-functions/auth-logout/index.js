"use strict";

export async function authLogout() {
  // Stateless JWT: client simply discards the token. Return ok.
  return { status: 200, json: { ok: true } };
}
