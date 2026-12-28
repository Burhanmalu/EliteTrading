// Individual Quotation API Route - Updated with Brand & Profit Tracking
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, hasPermission, canAccessQuotationProfitability, logActivity } from "@/lib/auth";
import { calculateSqFt, calculateQuotationTotals, calculateQuotationProfitability } from "@/lib/format";
import { normalizeAdditionalItems, parseAdditionalItemsJson, sumAdditionalItemsTotal } from "@/lib/quotation-additional-items";
import { normalizeCompanyBrand } from "@/lib/company-profiles";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const rawQuotation = await prisma.quotation.findUnique({
    where: { id },
    include: {
      customer: true,
      project: true,
      components: {
        orderBy: { sortOrder: "asc" },
        include: { brand: true },
      },
    },
  });

  if (!rawQuotation) {
    return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
  }

  const isFinance = canAccessQuotationProfitability(session);
  const quotation: Record<string, unknown> = isFinance
    ? { ...rawQuotation }
    : (() => {
        const qCopy: Record<string, unknown> = { ...rawQuotation };
        delete qCopy.totalPurchaseCost;
        delete qCopy.totalGrossProfit;
        delete qCopy.overallProfitMargin;
        qCopy.components = rawQuotation.components.map((c) => {
          const cCopy: Record<string, unknown> = { ...c };
          delete cCopy.purchasePrice;
          return cCopy;
        });
        return qCopy;
      })();

  const revisions = await prisma.quotation.findMany({
    where: { baseQuotationNumber: rawQuotation.baseQuotationNumber },
    select: {
      id: true,
      quotationNumber: true,
      revisionNumber: true,
      status: true,
      grandTotal: true,
      createdAt: true,
    },
    orderBy: { revisionNumber: "desc" },
  });

  return NextResponse.json({ quotation, revisions });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session, "quotations:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json();

    const existing = await prisma.quotation.findUnique({
      where: { id },
      include: { components: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    // Status or Approval update shortcut
    if (body.statusOnly) {
      const updateData: Record<string, unknown> = { status: body.status };
      if (body.status === "Approved") {
        updateData.approvalDate = body.approvalDate ? new Date(body.approvalDate) : new Date();
        if (body.approvalRemarks !== undefined) updateData.approvalRemarks = body.approvalRemarks;
        if (body.approvalDocumentUrl !== undefined) updateData.approvalDocumentUrl = body.approvalDocumentUrl;
        if (body.approvedByCustomer !== undefined) updateData.approvedByCustomer = body.approvedByCustomer;
      }
      const updated = await prisma.quotation.update({
        where: { id },
        data: updateData,
      });
      await logActivity({
        userId: session.id,
        action: body.status === "Approved" ? "APPROVE" : "STATUS_CHANGE",
        entityType: "QUOTATION",
        entityId: id,
        summary: `Changed quotation ${existing.quotationNumber} status to ${body.status}${
          body.approvalRemarks ? ` (${body.approvalRemarks})` : ""
        }`,
      });
      return NextResponse.json({ quotation: updated });
    }

    const rawComponents = Array.isArray(body.components) ? body.components : [];
    const candidateProductIds = Array.from(
      new Set<string>(
        rawComponents
          .map((c: Record<string, unknown>) => (c.productId ? String(c.productId) : ""))
          .filter(Boolean)
      )
    );
    const candidateBrandIds = Array.from(
      new Set<string>(
        rawComponents
          .map((c: Record<string, unknown>) => (c.brandId ? String(c.brandId) : ""))
          .filter(Boolean)
      )
    );
    const [existingProducts, existingBrands] = await Promise.all([
      candidateProductIds.length > 0
        ? prisma.product.findMany({ where: { id: { in: candidateProductIds } }, select: { id: true } })
        : Promise.resolve([]),
      candidateBrandIds.length > 0
        ? prisma.brand.findMany({ where: { id: { in: candidateBrandIds } }, select: { id: true } })
        : Promise.resolve([]),
    ]);
    const validProductSet = new Set(existingProducts.map((p) => p.id));
    const validBrandSet = new Set(existingBrands.map((b) => b.id));

    const compData = rawComponents.map((c: Record<string, unknown>, idx: number) => {
      const widthMm = Math.max(100, Number(c.widthMm) || 1800);
      const heightMm = Math.max(100, Number(c.heightMm) || 1500);
      const quantity = Math.max(1, Number(c.quantity) || 1);
      const sqFtPerUnit = calculateSqFt(widthMm, heightMm);
      const rawPricingItems = Array.isArray(c.pricingItems)
        ? c.pricingItems
        : typeof c.pricingItemsJson === "string"
        ? parseAdditionalItemsJson(c.pricingItemsJson, sqFtPerUnit)
        : [];
      const pricingItems = normalizeAdditionalItems(rawPricingItems, sqFtPerUnit);
      const totalValue = sumAdditionalItemsTotal(pricingItems);
      const unitPrice = quantity > 0 ? Number((totalValue / quantity).toFixed(2)) : 0;
      const ratePerSqFt = 0;
      const isPriceOverridden = false;

      const isFinance = canAccessQuotationProfitability(session);
      const existingComp = existing.components[idx];
      const purchasePrice = isFinance
        ? Math.max(0, Number(c.purchasePrice) || 0)
        : Number(existingComp?.purchasePrice || 0);

      const validProductId = c.productId && validProductSet.has(String(c.productId)) ? String(c.productId) : null;
      const validBrandId = c.brandId && validBrandSet.has(String(c.brandId)) ? String(c.brandId) : null;

      return {
        sortOrder: idx,
        code: String(c.code || `W${idx + 1}`),
        name: String(c.name || "Window / Door"),
        location: String(c.location || ""),
        ...(validProductId ? { product: { connect: { id: validProductId } } } : {}),
        categoryName: String(c.categoryName || ""),
        ...(validBrandId ? { brand: { connect: { id: validBrandId } } } : {}),
        brandName: c.brandName ? String(c.brandName) : null,
        purchasePrice,
        widthMm,
        heightMm,
        quantity,
        sqFtPerUnit,
        ratePerSqFt,
        unitPrice,
        totalValue,
        pricingItemsJson: JSON.stringify(pricingItems),
        isPriceOverridden,
        overrideReason: c.overrideReason ? String(c.overrideReason) : null,
        drawingType: String(c.drawingType || "SLIDING_3_TRACK_WINDOW"),
        drawingConfigJson:
          typeof c.drawingConfigJson === "string"
            ? c.drawingConfigJson
            : JSON.stringify(c.drawingConfig || {}),
        customImageUrl: c.customImageUrl ? String(c.customImageUrl) : null,
        showUpvcFields: Boolean(c.showUpvcFields),
        profileSystem: c.profileSystem ? String(c.profileSystem) : null,
        glassType: c.glassType ? String(c.glassType) : null,
        profileColour: c.profileColour ? String(c.profileColour) : null,
        meshType: c.meshType ? String(c.meshType) : null,
        track: c.track ? String(c.track) : null,
        trackRi: c.trackRi ? String(c.trackRi) : null,
        slidingSash: c.slidingSash ? String(c.slidingSash) : null,
        slidingSashRi: c.slidingSashRi ? String(c.slidingSashRi) : null,
        flymeshSash: c.flymeshSash ? String(c.flymeshSash) : null,
        mullionRi: c.mullionRi ? String(c.mullionRi) : null,
        locking: c.locking ? String(c.locking) : null,
        handleColour: c.handleColour ? String(c.handleColour) : null,
        handleType: c.handleType ? String(c.handleType) : null,
        lockableEspag: c.lockableEspag ? String(c.lockableEspag) : null,
        rollerType: c.rollerType ? String(c.rollerType) : null,
        additionalAccess: c.additionalAccess ? String(c.additionalAccess) : null,
        remarks: c.remarks ? String(c.remarks) : null,
        snapshotProductJson: JSON.stringify({
          code: c.code,
          name: c.name,
          categoryName: c.categoryName,
          brandName: c.brandName,
        }),
      };
    });

    const additionalItems =
      body.additionalItems !== undefined
        ? normalizeAdditionalItems(body.additionalItems)
        : parseAdditionalItemsJson(existing.additionalItemsJson);

    const totals = calculateQuotationTotals({
      components: compData,
      discountType: body.discountType || existing.discountType,
      discountValue:
        body.discountValue !== undefined
          ? Number(body.discountValue)
          : existing.discountValue,
      transportCharges:
        body.transportCharges !== undefined
          ? Number(body.transportCharges)
          : existing.transportCharges,
      installationCharges:
        body.installationCharges !== undefined
          ? Number(body.installationCharges)
          : existing.installationCharges,
      otherCharges:
        body.otherCharges !== undefined
          ? Number(body.otherCharges)
          : existing.otherCharges,
      additionalItemsTotal: 0,
      gstPercent:
        body.gstPercent !== undefined ? Number(body.gstPercent) : existing.gstPercent,
      taxTreatment: body.taxTreatment || existing.taxTreatment,
    });

    const profitSummary = calculateQuotationProfitability(compData);

    // Replace components cleanly inside transaction
    const quotation = await prisma.$transaction(async (tx) => {
      await tx.quotationComponent.deleteMany({ where: { quotationId: id } });
      return tx.quotation.update({
        where: { id },
        data: {
          companyBrand: body.companyBrand !== undefined ? normalizeCompanyBrand(body.companyBrand) : existing.companyBrand,
          customerName: body.customerName !== undefined ? String(body.customerName).trim() : existing.customerName,
          customerPhone: body.customerPhone !== undefined ? (body.customerPhone ? String(body.customerPhone).trim() : null) : existing.customerPhone,
          customerEmail: body.customerEmail !== undefined ? (body.customerEmail ? String(body.customerEmail).trim() : null) : existing.customerEmail,
          customerAddress: body.customerAddress !== undefined ? (body.customerAddress ? String(body.customerAddress).trim() : null) : existing.customerAddress,
          siteName: body.siteName ?? existing.siteName,
          siteLocation: body.siteLocation ?? existing.siteLocation,
          siteContactPerson: body.siteContactPerson ?? existing.siteContactPerson,
          siteContactNumber: body.siteContactNumber ?? existing.siteContactNumber,
          referredBy:
            body.referredBy !== undefined
              ? body.referredBy
                ? String(body.referredBy).trim()
                : null
              : existing.referredBy,
          quotationDate: body.quotationDate
            ? new Date(body.quotationDate)
            : existing.quotationDate,
          validUntil: body.validUntil ? new Date(body.validUntil) : existing.validUntil,
          referenceNumber: body.referenceNumber ?? existing.referenceNumber,
          salesperson: body.salesperson ?? existing.salesperson,
          remarks: body.remarks ?? existing.remarks,
          status: body.status ?? existing.status,
          gstPercent:
            body.gstPercent !== undefined ? Number(body.gstPercent) : existing.gstPercent,
          profileColour:
            body.profileColour !== undefined
              ? body.profileColour
                ? String(body.profileColour).trim()
                : null
              : existing.profileColour,
          taxTreatment: body.taxTreatment || existing.taxTreatment,
          discountType: body.discountType || existing.discountType,
          discountValue:
            body.discountValue !== undefined
              ? Number(body.discountValue)
              : existing.discountValue,
          transportCharges:
            body.transportCharges !== undefined
              ? Number(body.transportCharges)
              : existing.transportCharges,
          installationCharges:
            body.installationCharges !== undefined
              ? Number(body.installationCharges)
              : existing.installationCharges,
          otherCharges:
            body.otherCharges !== undefined
              ? Number(body.otherCharges)
              : existing.otherCharges,
          totalComponents: totals.totalComponents,
          totalSqFt: totals.totalSqFt,
          avgRatePerSqFt: totals.avgRatePerSqFt,
          subtotal: totals.subtotal,
          discountAmount: totals.discountAmount,
          taxableAmount: totals.taxableAmount,
          gstAmount: totals.gstAmount,
          grandTotal: totals.grandTotal,
          totalPurchaseCost: profitSummary.totalPurchaseCost,
          totalGrossProfit: profitSummary.totalGrossProfit,
          overallProfitMargin: profitSummary.overallProfitMargin,
          additionalItemsJson: JSON.stringify(additionalItems),
          termsText: body.termsText ?? existing.termsText,
          components: {
            create: compData,
          },
        },
        include: {
          customer: true,
          project: true,
          components: { orderBy: { sortOrder: "asc" } },
        },
      });
    });

    await logActivity({
      userId: session.id,
      action: "UPDATE",
      entityType: "QUOTATION",
      entityId: quotation.id,
      summary: `Updated quotation ${quotation.quotationNumber}`,
    });

    const returnQuotation: Record<string, unknown> = canAccessQuotationProfitability(session)
      ? { ...quotation }
      : (() => {
          const qCopy: Record<string, unknown> = { ...quotation };
          delete qCopy.totalPurchaseCost;
          delete qCopy.totalGrossProfit;
          delete qCopy.overallProfitMargin;
          qCopy.components = quotation.components.map((c) => {
            const cCopy: Record<string, unknown> = { ...c };
            delete cCopy.purchasePrice;
            return cCopy;
          });
          return qCopy;
        })();

    return NextResponse.json({ quotation: returnQuotation });
  } catch (error) {
    console.error("Update quotation error:", error);
    return NextResponse.json(
      { error: "Failed to update quotation" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session, "quotations:delete")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.quotation.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
  }

  await prisma.quotation.delete({ where: { id } });
  await logActivity({
    userId: session.id,
    action: "DELETE",
    entityType: "QUOTATION",
    entityId: id,
    summary: `Deleted quotation ${existing.quotationNumber}`,
  });

  return NextResponse.json({ ok: true });
}

