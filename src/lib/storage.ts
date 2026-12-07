import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { DomainError, isSupabaseConfigured } from "./db";
import { ALLOWED_UPLOAD_MIME_TYPES, MAX_UPLOAD_BYTES } from "./types";

const IS_READONLY_FS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const LOCAL_UPLOAD_DIR = IS_READONLY_FS
  ? path.join("/tmp", "vaultlite-uploads")
  : path.join(process.cwd(), "public", "uploads");

function hasValidMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
  if (mimeType === "application/pdf") {
    return buf.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (mimeType === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  return false;
}

export async function saveIdProofFile(file: File): Promise<{
  url: string;
  fileName: string;
  mimeType: string;
  size: number;
  storageBackend: "supabase" | "local";
}> {
  if (!file) {
    throw new DomainError("Please choose an ID proof file (PDF or JPG).", 400);
  }

  // Trap 5: Max 2 MB strict check
  if (file.size === 0) {
    throw new DomainError("Uploaded file cannot be empty.", 400);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new DomainError(
      "File too large: Maximum allowed ID proof size is 2 MB.",
      400
    );
  }

  const ext = path.extname(file.name).toLowerCase();
  const mimeType =
    file.type === "image/jpg" ? "image/jpeg" : file.type.toLowerCase();

  if (
    !ALLOWED_UPLOAD_MIME_TYPES.has(mimeType) ||
    ![".pdf", ".jpg", ".jpeg"].includes(ext)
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

  const safeBase = path
    .basename(file.name, ext)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 40);
  const storedName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safeBase}${ext}`;

  if (isSupabaseConfigured()) {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
    const objectPath = `kyc/${storedName}`;
    const { error } = await supabase.storage
      .from("id-proofs")
      .upload(objectPath, buffer, {
        contentType: mimeType,
        upsert: false,
      });
    if (error) {
      throw new DomainError(`Upload failed: ${error.message}`, 500);
    }
    const { data } = supabase.storage.from("id-proofs").getPublicUrl(objectPath);
    return {
      url: data.publicUrl,
      fileName: file.name,
      mimeType,
      size: file.size,
      storageBackend: "supabase",
    };
  }

  fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
  const filePath = path.join(LOCAL_UPLOAD_DIR, storedName);
  fs.writeFileSync(filePath, buffer);

  return {
    url: `/uploads/${storedName}`,
    fileName: file.name,
    mimeType,
    size: file.size,
    storageBackend: "local",
  };
}
