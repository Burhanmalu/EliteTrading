import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { readStoredFile } from "@/lib/file-storage";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const safeName = path.basename(decodeURIComponent(filename));
    if (!safeName || safeName.includes("..")) {
      return NextResponse.json({ error: "Invalid file name" }, { status: 400 });
    }

    const localFallback = path.join(process.cwd(), "public", "uploads", safeName);
    const file = await readStoredFile(`uploads/${safeName}`, localFallback);
    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const ext = path.extname(safeName).toLowerCase();
    return new NextResponse(new Uint8Array(file.data), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "X-Content-Type-Options": "nosniff",
        ...(ext === ".svg"
          ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" }
          : {}),
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
