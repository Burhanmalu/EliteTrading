import { NextRequest, NextResponse } from "next/server";
import { getSession, hasPermission } from "@/lib/auth";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

const ALLOWED_EXTENSIONS = new Set([".dwg", ".dxf", ".svg", ".pdf", ".png", ".jpg", ".jpeg"]);
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

function normalizeFormat(ext: string): string {
  const clean = ext.replace(".", "").toUpperCase();
  return clean === "JPEG" ? "JPG" : clean;
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.roleName !== "ADMIN" && !hasPermission(session, "settings:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No CAD file provided" }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        {
          error:
            "Unsupported CAD file format. Allowed formats: DWG, DXF, SVG, PDF, PNG, JPG, JPEG.",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0) {
      return NextResponse.json({ error: "Uploaded file is empty" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File size exceeds 25 MB maximum limit." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Store outside public/ so private storage paths are never exposed directly
    const storageDir = path.join(process.cwd(), "storage", "cad-uploads");
    await mkdir(storageDir, { recursive: true });

    const safeBase = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storedName = `${Date.now()}-${safeBase}`;
    const fullPath = path.join(storageDir, storedName);
    await writeFile(fullPath, buffer);

    return NextResponse.json(
      {
        cadFileUrl: `/api/cad-files/${encodeURIComponent(storedName)}`,
        cadFileName: file.name,
        cadFileFormat: normalizeFormat(ext),
        cadFileSize: buffer.length,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CAD upload error:", error);
    return NextResponse.json({ error: "Failed to upload CAD file" }, { status: 500 });
  }
}
