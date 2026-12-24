import crypto from "crypto";
import path from "path";
import { mkdir, readFile, stat, unlink, writeFile } from "fs/promises";
import { prisma } from "./prisma";

export type StorageDriver = "postgres" | "local";
export type FileCategory = "UPLOAD" | "CAD";

export const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".dxf": "application/dxf",
  ".dwg": "application/acad",
};

export function getStorageDriver(): StorageDriver {
  const raw = (process.env.STORAGE_DRIVER || "").trim().toLowerCase();
  if (raw === "local" && process.env.VERCEL !== "1") {
    return "local";
  }
  // Default to PostgreSQL persistent storage when STORAGE_DRIVER=postgres or on Vercel
  return "postgres";
}

/**
 * Validates file signature/magic bytes and rejects dangerous SVG payloads
 * instead of trusting the client-supplied MIME type.
 */
export function validateFileContent(buffer: Buffer, ext: string): string | null {
  if (buffer.length === 0) return "Uploaded file is empty.";
  const lower = ext.toLowerCase();

  if (lower === ".png") {
    if (
      buffer.length < 4 ||
      buffer[0] !== 0x89 ||
      buffer[1] !== 0x50 ||
      buffer[2] !== 0x4e ||
      buffer[3] !== 0x47
    ) {
      return "Invalid PNG file signature.";
    }
    return null;
  }

  if (lower === ".jpg" || lower === ".jpeg") {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return "Invalid JPEG file signature.";
    }
    return null;
  }

  if (lower === ".webp") {
    if (
      buffer.length < 12 ||
      buffer.subarray(0, 4).toString("ascii") !== "RIFF" ||
      buffer.subarray(8, 12).toString("ascii") !== "WEBP"
    ) {
      return "Invalid WEBP file signature.";
    }
    return null;
  }

  if (lower === ".pdf") {
    if (buffer.length < 5 || buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return "Invalid PDF file signature.";
    }
    return null;
  }

  if (lower === ".svg") {
    const text = buffer.toString("utf8");
    if (!/<svg[\s>]/i.test(text)) {
      return "Invalid SVG file: missing <svg> root element.";
    }
    if (
      /<script[\s>]/i.test(text) ||
      /\son[a-z]+\s*=/i.test(text) ||
      /javascript\s*:/i.test(text)
    ) {
      return "Unsafe SVG content rejected (scripts or event handlers are not allowed).";
    }
    return null;
  }

  if (lower === ".dwg") {
    if (buffer.length < 6 || !buffer.subarray(0, 4).toString("ascii").startsWith("AC10")) {
      return "Invalid DWG file signature.";
    }
    return null;
  }

  if (lower === ".dxf") {
    // DXF is ASCII/UTF-8 text
    if (buffer.subarray(0, Math.min(buffer.length, 512)).includes(0x00)) {
      return "Invalid DXF text file.";
    }
    return null;
  }

  return "Unsupported file extension.";
}

export async function saveStoredFile(params: {
  category: FileCategory;
  originalName: string;
  buffer: Buffer;
}): Promise<{
  storageKey: string;
  storedName: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}> {
  const { category, originalName, buffer } = params;
  const ext = path.extname(originalName).toLowerCase();
  const mimeType = MIME_BY_EXT[ext] || "application/octet-stream";
  const safeBase = originalName.replace(/[^a-zA-Z0-9._-]/g, "_") || `file${ext}`;
  const uniquePrefix = `${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
  const storedName = `${uniquePrefix}-${safeBase}`;
  const folder = category === "CAD" ? "cad-uploads" : "uploads";
  const storageKey = `${folder}/${storedName}`;
  const url =
    category === "CAD"
      ? `/api/cad-files/${encodeURIComponent(storedName)}`
      : `/api/uploads/${encodeURIComponent(storedName)}`;

  if (getStorageDriver() === "postgres") {
    await prisma.storedFile.create({
      data: {
        storageKey,
        category,
        originalName,
        mimeType,
        sizeBytes: buffer.length,
        dataBase64: buffer.toString("base64"),
      },
    });
  } else {
    const dir =
      category === "CAD"
        ? path.join(process.cwd(), "storage", "cad-uploads")
        : path.join(process.cwd(), "public", "uploads");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, storedName), buffer);
  }

  return {
    storageKey,
    storedName,
    url,
    mimeType,
    sizeBytes: buffer.length,
  };
}

export async function readStoredFile(
  storageKey: string,
  localFallbackPath?: string
): Promise<{ data: Buffer; mimeType: string; originalName: string } | null> {
  const row = await prisma.storedFile.findUnique({
    where: { storageKey },
    select: { dataBase64: true, mimeType: true, originalName: true },
  });
  if (row) {
    return {
      data: Buffer.from(row.dataBase64, "base64"),
      mimeType: row.mimeType,
      originalName: row.originalName,
    };
  }

  if (localFallbackPath) {
    try {
      await stat(localFallbackPath);
      const data = await readFile(localFallbackPath);
      const ext = path.extname(localFallbackPath).toLowerCase();
      return {
        data,
        mimeType: MIME_BY_EXT[ext] || "application/octet-stream",
        originalName: path.basename(localFallbackPath),
      };
    } catch {
      return null;
    }
  }

  return null;
}

export async function deleteStoredFile(
  storageKey: string,
  localFallbackPath?: string
): Promise<void> {
  await prisma.storedFile.deleteMany({ where: { storageKey } });
  if (localFallbackPath) {
    try {
      await stat(localFallbackPath);
      await unlink(localFallbackPath);
    } catch {
      // ignore missing local file
    }
  }
}
