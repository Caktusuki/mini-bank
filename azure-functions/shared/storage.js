"use strict";

import crypto from "node:crypto";
import { BlobSASPermissions, BlobServiceClient } from "@azure/storage-blob";
import { DomainError } from "./errors.js";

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
    blobServiceClient = BlobServiceClient.fromConnectionString(connString);
  }
  return blobServiceClient;
}

async function getContainerClient() {
  if (!containerClient) {
    const containerName =
      process.env.AZURE_STORAGE_CONTAINER_NAME || "kyc-id-proofs";
    const serviceClient = getBlobServiceClient();
    containerClient = serviceClient.getContainerClient(containerName);
    await containerClient.createIfNotExists();
  }
  return containerClient;
}

export async function saveIdProofFile(file) {
  if (!file) {
    throw new DomainError("Please choose an ID proof file (PDF or JPG).", 400);
  }

  if (file.size === 0) {
    throw new DomainError("Uploaded file cannot be empty.", 400);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new DomainError(
      "File too large: Maximum allowed ID proof size is 2 MB.",
      400
    );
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
    throw new DomainError(
      "Invalid file format: Only PDF and JPG/JPEG ID proofs are allowed.",
      400
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasValidMagicBytes(buffer, mimeType)) {
    throw new DomainError(
      "File content does not match PDF or JPG format.",
      400
    );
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

  const sasUrl = await blockBlobClient.generateSasUrl({
    expiresOn: new Date(Date.now() + 60 * 60 * 1000),
    permissions: BlobSASPermissions.parse("r"),
  });

  return {
    url: sasUrl,
    fileName: file.name,
    mimeType,
    size: file.size,
    storageBackend: "azure-blob",
  };
}
