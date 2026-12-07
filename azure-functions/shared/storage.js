"use strict";

import crypto from "node:crypto";
import { BlobServiceClient } from "@azure/storage-blob";

/**
 * Azure Blob Storage data layer for KYC ID proof uploads.
 *
 * KYC uploads go to a private Blob container, accessed via short-lived SAS URLs.
 * Existing validation is kept inside the upload Function before upload:
 *   - max 2 MB
 *   - PDF or JPG only
 *   - magic-byte check
 *
 * storageBackend flips from local to azure-blob.
 */

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_TYPES = new Set(["application/pdf", "image/jpeg"]);
const ALLOWED_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg"]);

let blobServiceClient = null;
let containerClient = null;

function hasValidMagicBytes(buf, mimeType) {
  if (buf.length < 4) return false;
  if (mimeType === "application/pdf") {
    return buf.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (mimeType === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  return false;
}

function getBlobServiceClient() {
  if (!blobServiceClient) {
    const connString = process.env.AZURE_STORAGE_CONNECTION_STRING;
    if (!connString) {
      throw new Error(
        "AZURE_STORAGE_CONNECTION_STRING must be set in local.settings.json / Function App settings."
      );
    }
    blobServiceClient = new BlobServiceClient(connString);
  }
  return blobServiceClient;
}

async function getContainerClient() {
  if (!containerClient) {
    const containerName =
      process.env.AZURE_STORAGE_CONTAINER_NAME || "kyc-id-proofs";
    const serviceClient = getBlobServiceClient();
    containerClient = serviceClient.getContainerClient(containerName);
    await containerClient.createIfNotExists({ access: "private" });
  }
  return containerClient;
}

export async function saveIdProofFile(file) {
  if (!file) {
    const err = new Error("Please choose an ID proof file (PDF or JPG).");
    err.statusCode = 400;
    throw err;
  }

  // Max 2 MB strict check
  if (file.size === 0) {
    const err = new Error("Uploaded file cannot be empty.");
    err.statusCode = 400;
    throw err;
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    const err = new Error(
      "File too large: Maximum allowed ID proof size is 2 MB."
    );
    err.statusCode = 400;
    throw err;
  }

  const ext = (file.name || "").toLowerCase();
  const dotIndex = ext.lastIndexOf(".");
  const extension = dotIndex >= 0 ? ext.slice(dotIndex) : "";
  const mimeType =
    file.type === "image/jpg" ? "image/jpeg" : (file.type || "").toLowerCase();

  if (
    !ALLOWED_MIME_TYPES.has(mimeType) ||
    !ALLOWED_EXTENSIONS.has(extension)
  ) {
    const err = new Error(
      "Invalid file format: Only PDF and JPG/JPEG ID proofs are allowed."
    );
    err.statusCode = 400;
    throw err;
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (!hasValidMagicBytes(buffer, mimeType)) {
    const err = new Error("File content does not match PDF or JPG format.");
    err.statusCode = 400;
    throw err;
  }

  const safeBase = (file.name || "file")
    .slice(0, dotIndex >= 0 ? dotIndex : undefined)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 40);
  const storedName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safeBase}${extension}`;

  const container = await getContainerClient();
  const blockBlobClient = container.getBlockBlobClient(storedName);
  await blockBlobClient.uploadData(buffer, {
    blobHTTPHeaders: { blobContentType: mimeType },
  });

  // Generate a short-lived SAS URL (valid 1 hour) for private container access
  const sasToken = blockBlobClient.generateSasUrl({
    expiresOn: new Date(Date.now() + 60 * 60 * 1000),
    permissions: "r", // read only
  });

  return {
    url: sasToken,
    fileName: file.name,
    mimeType,
    size: file.size,
    storageBackend: "azure-blob",
  };
}
