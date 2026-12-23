import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { readFile, stat } from "fs/promises";
import path from "path";

const MIME_MAP: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".dxf": "application/dxf",
  ".dwg": "application/acad",
};

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { filename } = await context.params;
    const safeName = path.basename(decodeURIComponent(filename));
    if (!safeName || safeName.includes("..")) {
      return NextResponse.json({ error: "Invalid file name" }, { status: 400 });
    }

    const fullPath = path.join(process.cwd(), "storage", "cad-uploads", safeName);
    await stat(fullPath);
    const buffer = await readFile(fullPath);

    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_MAP[ext] || "application/octet-stream";
    const download = new URL(req.url).searchParams.get("download") === "1";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": download
          ? `attachment; filename="${safeName.replace(/^\d+-/, "")}"`
          : `inline; filename="${safeName.replace(/^\d+-/, "")}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "CAD file not found" }, { status: 404 });
  }
}
