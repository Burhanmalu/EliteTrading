import fs from "fs";
import path from "path";
import { prisma } from "../src/lib/prisma";
import { MIME_BY_EXT } from "../src/lib/file-storage";

async function migrateFolder(dirPath: string, prefix: "uploads" | "cad-uploads", category: "UPLOAD" | "CAD") {
  if (!fs.existsSync(dirPath)) return { scanned: 0, migrated: 0, skipped: 0 };
  const entries = fs.readdirSync(dirPath, { withFileTypes: true }).filter((e) => e.isFile());
  let migrated = 0;
  let skipped = 0;

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    const storageKey = `${prefix}/${entry.name}`;
    const existing = await prisma.storedFile.findUnique({
      where: { storageKey },
      select: { id: true, sizeBytes: true },
    });
    if (existing) {
      skipped += 1;
      continue;
    }

    const buf = fs.readFileSync(fullPath);
    const ext = path.extname(entry.name).toLowerCase();
    const mimeType = MIME_BY_EXT[ext] || "application/octet-stream";

    await prisma.storedFile.upsert({
      where: { storageKey },
      update: {},
      create: {
        storageKey,
        category,
        originalName: entry.name.replace(/^\d+-/, ""),
        mimeType,
        sizeBytes: buf.length,
        dataBase64: buf.toString("base64"),
      },
    });
    migrated += 1;
  }

  return { scanned: entries.length, migrated, skipped };
}

async function main() {
  const uploadsRes = await migrateFolder(
    path.join(process.cwd(), "public", "uploads"),
    "uploads",
    "UPLOAD"
  );
  const cadRes = await migrateFolder(
    path.join(process.cwd(), "storage", "cad-uploads"),
    "cad-uploads",
    "CAD"
  );

  const totalInDb = await prisma.storedFile.count();
  console.log(JSON.stringify({ uploadsRes, cadRes, totalInDb }, null, 2));
}

main()
  .catch((err) => {
    console.error("Migration error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
