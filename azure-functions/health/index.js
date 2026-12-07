"use strict";

export async function health() {
  return {
    status: 200,
    json: {
      ok: true,
      backend: "azure-blob",
      timestamp: new Date().toISOString(),
    },
  };
}
