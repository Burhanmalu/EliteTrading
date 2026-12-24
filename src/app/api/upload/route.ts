import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { saveStoredFile, validateFileContent } from "@/lib/file-storage";
import path from "path";

const ALLOWED_EXT = new Set([".png", ".jpg", ".jpeg", ".svg", ".webp"]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size <= 0) {
      return NextResponse.json({ error: "Uploaded file is empty" }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "File size exceeds 10 MB limit" }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!ALLOWED_EXT.has(ext)) {
      return NextResponse.json(
        { error: "Unsupported file format. Allowed: PNG, JPG, JPEG, SVG, WEBP" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const validationErr = validateFileContent(buffer, ext);
    if (validationErr) {
      return NextResponse.json({ error: validationErr }, { status: 400 });
    }

    const saved = await saveStoredFile({
      category: "UPLOAD",
      originalName: file.name,
      buffer,
    });

    return NextResponse.json({ url: saved.url }, { status: 201 });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
