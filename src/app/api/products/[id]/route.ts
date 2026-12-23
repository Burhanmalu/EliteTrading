import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getSession, hasPermission, logActivity } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.roleName !== "ADMIN" && !hasPermission(session, "settings:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json();

    const product = await prisma.product.update({
      where: { id },
      data: {
        name: body.name,
        code: body.code,
        categoryId: body.categoryId,
        brandId: body.brandId || null,
        drawingType: body.drawingType,
        defaultPanelsJson: body.defaultPanelsJson ? String(body.defaultPanelsJson) : undefined,
        designMode: body.designMode !== undefined ? (body.designMode === "UPLOAD" ? "UPLOAD" : "MANUAL") : undefined,
        cadFileUrl: body.cadFileUrl !== undefined ? (body.cadFileUrl || null) : undefined,
        cadFileName: body.cadFileName !== undefined ? (body.cadFileName || null) : undefined,
        cadFileFormat: body.cadFileFormat !== undefined ? (body.cadFileFormat || null) : undefined,
        cadFileSize: body.cadFileSize !== undefined ? (body.cadFileSize ? Number(body.cadFileSize) : null) : undefined,
        defaultWidthMm: Number(body.defaultWidthMm) || 1800,
        defaultHeightMm: Number(body.defaultHeightMm) || 1500,
        defaultRatePerSqFt: Number(body.defaultRatePerSqFt) || 550,
        showUpvcFields:
          body.showUpvcFields === undefined || body.showUpvcFields === null
            ? null
            : Boolean(body.showUpvcFields),
        description: body.description || null,
        isActive: body.isActive ?? true,
      },
    });

    if (body.spec) {
      await prisma.productSpecification.upsert({
        where: { productId: id },
        update: {
          profileSystem: body.spec.profileSystem || null,
          glassType: body.spec.glassType || null,
          profileColour: body.spec.profileColour || null,
          meshType: body.spec.meshType || null,
          track: body.spec.track || null,
          trackRi: body.spec.trackRi || null,
          slidingSash: body.spec.slidingSash || null,
          slidingSashRi: body.spec.slidingSashRi || null,
          flymeshSash: body.spec.flymeshSash || null,
          mullionRi: body.spec.mullionRi || null,
          locking: body.spec.locking || null,
          handleColour: body.spec.handleColour || null,
          handleType: body.spec.handleType || null,
          lockableEspag: body.spec.lockableEspag || null,
          rollerType: body.spec.rollerType || null,
        },
        create: {
          productId: id,
          profileSystem: body.spec.profileSystem || null,
          glassType: body.spec.glassType || null,
          profileColour: body.spec.profileColour || null,
          meshType: body.spec.meshType || null,
          track: body.spec.track || null,
          trackRi: body.spec.trackRi || null,
          slidingSash: body.spec.slidingSash || null,
          slidingSashRi: body.spec.slidingSashRi || null,
          flymeshSash: body.spec.flymeshSash || null,
          mullionRi: body.spec.mullionRi || null,
          locking: body.spec.locking || null,
          handleColour: body.spec.handleColour || null,
          handleType: body.spec.handleType || null,
          lockableEspag: body.spec.lockableEspag || null,
          rollerType: body.spec.rollerType || null,
        },
      });
    }

    await logActivity({
      userId: session.id,
      action: "UPDATE",
      entityType: "PRODUCT",
      entityId: product.id,
      summary: `Updated product ${product.name}`,
    });

    return NextResponse.json({ product });
  } catch (error) {
    console.error("Update product error:", error);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.roleName !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden: Only Admin users can delete products." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const mode = req.nextUrl.searchParams.get("mode");
    const force = req.nextUrl.searchParams.get("force") === "true";

    const existing = await prisma.product.findUnique({
      where: { id },
      include: { images: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Product template not found." }, { status: 404 });
    }

    const quotationCount = await prisma.quotationComponent.count({
      where: { productId: id },
    });

    // Archive option for products referenced by existing quotations
    if (mode === "archive") {
      await prisma.product.update({
        where: { id },
        data: { isActive: false },
      });
      await logActivity({
        userId: session.id,
        action: "UPDATE",
        entityType: "PRODUCT",
        entityId: id,
        summary: `Archived product ${existing.name} (${existing.code})`,
      });
      return NextResponse.json({ ok: true, archived: true, quotationCount });
    }

    // Quotation protection: warn before deleting if referenced by quotations
    if (quotationCount > 0 && !force) {
      return NextResponse.json(
        {
          error: `This product is referenced by ${quotationCount} existing quotation component(s).`,
          inUse: true,
          quotationCount,
        },
        { status: 409 }
      );
    }

    // Transactionally delete product and dependent records (preserving QuotationComponent snapshots via SetNull)
    await prisma.$transaction(async (tx) => {
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.productSpecification.deleteMany({ where: { productId: id } });
      await tx.product.delete({ where: { id } });
    });

    await logActivity({
      userId: session.id,
      action: "DELETE",
      entityType: "PRODUCT",
      entityId: id,
      summary: `Deleted product ${existing.name} (${existing.code})`,
    });

    // Safely clean up uploaded CAD file if no other Product or QuotationComponent references it
    if (existing.cadFileUrl && existing.cadFileUrl.startsWith("/api/cad-files/")) {
      const refProd = await prisma.product.count({ where: { cadFileUrl: existing.cadFileUrl } });
      const refComp = await prisma.quotationComponent.count({ where: { customImageUrl: existing.cadFileUrl } });
      if (refProd === 0 && refComp === 0) {
        const safeName = path.basename(existing.cadFileUrl.split("?")[0]);
        const diskPath = path.join(process.cwd(), "storage", "cad-uploads", safeName);
        if (fs.existsSync(diskPath)) {
          try {
            fs.unlinkSync(diskPath);
          } catch {
            // ignore unlink errors
          }
        }
      }
    }

    // Safely clean up product images under public/uploads if unreferenced
    for (const img of existing.images || []) {
      if (img.url && img.url.startsWith("/uploads/")) {
        const refImg = await prisma.productImage.count({ where: { url: img.url } });
        const refComp = await prisma.quotationComponent.count({ where: { customImageUrl: img.url } });
        if (refImg === 0 && refComp === 0) {
          const safeName = path.basename(img.url.split("?")[0]);
          const diskPath = path.join(process.cwd(), "public", "uploads", safeName);
          if (fs.existsSync(diskPath)) {
            try {
              fs.unlinkSync(diskPath);
            } catch {
              // ignore unlink errors
            }
          }
        }
      }
    }

    return NextResponse.json({ ok: true, deleted: true, quotationCount });
  } catch (error) {
    console.error("Delete product error:", error);
    return NextResponse.json({ error: "Failed to delete product template." }, { status: 500 });
  }
}

