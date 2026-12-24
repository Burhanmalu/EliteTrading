import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { readStoredFile } from "@/lib/file-storage";
import path from "path";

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

    const localFallback = path.join(process.cwd(), "storage", "cad-uploads", safeName);
    const file = await readStoredFile(`cad-uploads/${safeName}`, localFallback);
    if (!file) {
      return NextResponse.json({ error: "CAD file not found" }, { status: 404 });
    }

    const ext = path.extname(safeName).toLowerCase();
    const download = new URL(req.url).searchParams.get("download") === "1";

    return new NextResponse(new Uint8Array(file.data), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "X-Content-Type-Options": "nosniff",
        ...(ext === ".svg"
          ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" }
          : {}),
        "Content-Disposition": download
          ? `attachment; filename="${safeName.replace(/^\d+-[a-f0-9]+-/, "").replace(/^\d+-/, "")}"`
          : `inline; filename="${safeName.replace(/^\d+-[a-f0-9]+-/, "").replace(/^\d+-/, "")}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "CAD file not found" }, { status: 404 });
  }
}
