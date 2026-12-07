"use strict";

/**
 * DomainError mirrors the Next.js DomainError class so Azure Functions
 * can return consistent HTTP status codes for business-logic failures.
 */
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

/**
 * handleApiError converts a thrown error into an Azure Functions HTTP response.
 */
export function handleApiError(err) {
  if (err instanceof DomainError) {
    return { status: err.statusCode, json: { error: err.message } };
  }
  const message = err && err.message ? err.message : "Unexpected internal server error.";
  return { status: 500, json: { error: message } };
}
