"use strict";

export class DomainError extends Error {
  #statusCode;
  constructor(message, statusCode = 400) {
    super(message);
    this.name = "DomainError";
    this.#statusCode = statusCode;
  }
  get statusCode() {
    return this.#statusCode;
  }
}

export function handleApiError(err) {
  if (err instanceof DomainError) {
    return { status: err.statusCode, jsonBody: { error: err.message } };
  }
  const message =
    err && err.message ? err.message : "Unexpected internal server error.";
  return { status: 500, jsonBody: { error: message } };
}
