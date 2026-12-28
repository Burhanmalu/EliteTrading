import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, hasPermission, canAccessQuotationProfitability, logActivity } from "@/lib/auth";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session, "quotations:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const source = await prisma.quotation.findUnique({
    where: { id },
    include: { components: { orderBy: { sortOrder: "asc" } } },
  });

  if (!source) {
    return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
  }

  const latest = await prisma.quotation.findFirst({
    where: { baseQuotationNumber: source.baseQuotationNumber },
    orderBy: { revisionNumber: "desc" },
  });

  const nextRev = (latest?.revisionNumber || 1) + 1;
  const revNumber = `${source.baseQuotationNumber}-R${nextRev}`;

  let creatorId = session.id;
  const existingCreator = await prisma.user.findUnique({ where: { id: creatorId } });
  if (!existingCreator) {
    const fallbackUser = await prisma.user.findFirst({
      where: { OR: [{ email: session.email }, { role: { name: "ADMIN" } }, { isActive: true }] },
    });
    if (fallbackUser) creatorId = fallbackUser.id;
  }

  const revision = await prisma.quotation.create({
    data: {
      quotationNumber: revNumber,
      baseQuotationNumber: source.baseQuotationNumber,
      revisionNumber: nextRev,
      companyBrand: source.companyBrand,
      ...(source.customerId ? { customer: { connect: { id: source.customerId } } } : {}),
      customerName: source.customerName,
      customerPhone: source.customerPhone,
      customerEmail: source.customerEmail,
      customerAddress: source.customerAddress,
      ...(source.projectId ? { project: { connect: { id: source.projectId } } } : {}),
      ...(creatorId ? { createdBy: { connect: { id: creatorId } } } : {}),
      siteName: source.siteName,
      siteLocation: source.siteLocation,
      siteContactPerson: source.siteContactPerson,
      siteContactNumber: source.siteContactNumber,
      referredBy: source.referredBy,
      quotationDate: new Date(),
      referenceNumber: source.referenceNumber,
      salesperson: source.salesperson || session.name,
      remarks: source.remarks,
      status: "Draft",
      gstPercent: source.gstPercent,
      taxTreatment: source.taxTreatment,
      discountType: source.discountType,
      discountValue: source.discountValue,
      transportCharges: source.transportCharges,
      installationCharges: source.installationCharges,
      otherCharges: source.otherCharges,
      totalComponents: source.totalComponents,
      totalSqFt: source.totalSqFt,
      avgRatePerSqFt: source.avgRatePerSqFt,
      subtotal: source.subtotal,
      discountAmount: source.discountAmount,
      taxableAmount: source.taxableAmount,
      gstAmount: source.gstAmount,
      grandTotal: source.grandTotal,
      totalPurchaseCost: source.totalPurchaseCost,
      totalGrossProfit: source.totalGrossProfit,
      overallProfitMargin: source.overallProfitMargin,
      snapshotCustomerJson: source.snapshotCustomerJson,
      additionalItemsJson: source.additionalItemsJson,
      termsText: source.termsText,
      components: {
        create: source.components.map((c) => ({
          sortOrder: c.sortOrder,
          code: c.code,
          name: c.name,
          location: c.location,
          ...(c.productId ? { product: { connect: { id: c.productId } } } : {}),
          categoryName: c.categoryName,
          ...(c.brandId ? { brand: { connect: { id: c.brandId } } } : {}),
          brandName: c.brandName,
          purchasePrice: c.purchasePrice,
          widthMm: c.widthMm,
          heightMm: c.heightMm,
          quantity: c.quantity,
          sqFtPerUnit: c.sqFtPerUnit,
          ratePerSqFt: c.ratePerSqFt,
          unitPrice: c.unitPrice,
          totalValue: c.totalValue,
          pricingItemsJson: c.pricingItemsJson,
          isPriceOverridden: c.isPriceOverridden,
          overrideReason: c.overrideReason,
          drawingType: c.drawingType,
          drawingConfigJson: c.drawingConfigJson,
          customImageUrl: c.customImageUrl,
          showUpvcFields: c.showUpvcFields,
          profileSystem: c.profileSystem,
          glassType: c.glassType,
          profileColour: c.profileColour,
          meshType: c.meshType,
          track: c.track,
          trackRi: c.trackRi,
          slidingSash: c.slidingSash,
          slidingSashRi: c.slidingSashRi,
          flymeshSash: c.flymeshSash,
          mullionRi: c.mullionRi,
          locking: c.locking,
          handleColour: c.handleColour,
          handleType: c.handleType,
          lockableEspag: c.lockableEspag,
          rollerType: c.rollerType,
          additionalAccess: c.additionalAccess,
          remarks: c.remarks,
          snapshotProductJson: c.snapshotProductJson,
        })),
      },
    },
  });

  await logActivity({
    userId: session.id,
    action: "CREATE",
    entityType: "QUOTATION",
    entityId: revision.id,
    summary: `Created revision ${revision.quotationNumber}`,
  });

  const returnQuotation: Record<string, unknown> = canAccessQuotationProfitability(session)
    ? { ...revision }
    : (() => {
        const qCopy: Record<string, unknown> = { ...revision };
        delete qCopy.totalPurchaseCost;
        delete qCopy.totalGrossProfit;
        delete qCopy.overallProfitMargin;
        return qCopy;
      })();

  return NextResponse.json({ quotation: returnQuotation }, { status: 201 });
}

