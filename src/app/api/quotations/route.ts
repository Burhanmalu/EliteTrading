// Technical Quotations API Handler - Updated with Brand & Profit Tracking
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, hasPermission, canAccessQuotationProfitability, logActivity } from "@/lib/auth";
import { calculateSqFt, calculateQuotationTotals, calculateQuotationProfitability } from "@/lib/format";
import {
  normalizeAdditionalItems,
  parseAdditionalItemsJson,
  sumAdditionalItemsTotal,
} from "@/lib/quotation-additional-items";
import { getCompanyProfileByBrand, normalizeCompanyBrand } from "@/lib/company-profiles";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const search = (searchParams.get("search") || "").trim();
  const status = (searchParams.get("status") || "").trim();
  const companyBrand = (searchParams.get("companyBrand") || "").trim();
  const sortBy = searchParams.get("sortBy") || "quotationDate";
  const sortDir = searchParams.get("sortDir") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || 10)));

  const where: Record<string, unknown> = {};
  if (search) {
    where.OR = [
      { quotationNumber: { contains: search, mode: "insensitive" } },
      { referenceNumber: { contains: search, mode: "insensitive" } },
      { salesperson: { contains: search, mode: "insensitive" } },
      { customerName: { contains: search, mode: "insensitive" } },
      { customerPhone: { contains: search, mode: "insensitive" } },
      { siteName: { contains: search, mode: "insensitive" } },
      { customer: { name: { contains: search, mode: "insensitive" } } },
    ];
  }
  if (status && status !== "ALL") where.status = status;
  if (companyBrand && companyBrand !== "ALL") where.companyBrand = normalizeCompanyBrand(companyBrand);

  const allowedSort: Record<string, string> = {
    quotationNumber: "quotationNumber",
    quotationDate: "quotationDate",
    grandTotal: "grandTotal",
    status: "status",
    createdAt: "createdAt",
  };
  const orderField = allowedSort[sortBy] || "quotationDate";

  const [total, rawItems] = await Promise.all([
    prisma.quotation.count({ where }),
    prisma.quotation.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, customerCode: true, mobile: true, alternateNumber: true } },
      },
      orderBy: { [orderField]: sortDir },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const isFinance = canAccessQuotationProfitability(session);
  const items = isFinance
    ? rawItems
    : rawItems.map((q) => {
        const copy: Record<string, unknown> = { ...q };
        delete copy.totalPurchaseCost;
        delete copy.totalGrossProfit;
        delete copy.overallProfitMargin;
        return copy;
      });

  return NextResponse.json({
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session, "quotations:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const companyBrand = normalizeCompanyBrand(body.companyBrand);
    const customerName = String(body.customerName || "").trim();
    const customerPhone = body.customerPhone ? String(body.customerPhone).trim() : null;
    const customerEmail = body.customerEmail ? String(body.customerEmail).trim() : null;
    const customerAddress = body.customerAddress ? String(body.customerAddress).trim() : null;

    if (!customerName) {
      return NextResponse.json(
        { error: "Customer Name is required" },
        { status: 400 }
      );
    }

    const settings = await getCompanyProfileByBrand(companyBrand);
    const prefix = settings?.quotationPrefix || (companyBrand === "NATIONAL" ? "NAT" : "ET");
    const year = new Date().getFullYear();
    const brandCount = await prisma.quotation.count({ where: { companyBrand } });
    let seqNum = brandCount + 1;
    const format = settings?.quotationNumberFormat || "{PREFIX}-{YEAR}-{SEQ}";
    const buildNum = (seq: number) =>
      format
        .replace("{PREFIX}", prefix)
        .replace("{YEAR}", String(year))
        .replace("{SEQ}", String(seq).padStart(4, "0"));

    let quotationNumber = body.quotationNumber?.trim() || buildNum(seqNum);
    while (await prisma.quotation.findUnique({ where: { quotationNumber }, select: { id: true } })) {
      seqNum += 1;
      quotationNumber = buildNum(seqNum);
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
      const purchasePrice = isFinance ? Math.max(0, Number(c.purchasePrice) || 0) : 0;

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

    const additionalItems = normalizeAdditionalItems(body.additionalItems);

    const totals = calculateQuotationTotals({
      components: compData,
      discountType: body.discountType || "PERCENT",
      discountValue: Number(body.discountValue) || 0,
      transportCharges: Number(body.transportCharges) || 0,
      installationCharges: Number(body.installationCharges) || 0,
      otherCharges: Number(body.otherCharges) || 0,
      additionalItemsTotal: 0,
      gstPercent:
        body.gstPercent !== undefined
          ? Number(body.gstPercent)
          : settings?.defaultGstPercent ?? 18,
      taxTreatment: body.taxTreatment || "EXCLUSIVE",
    });

    const profitSummary = calculateQuotationProfitability(compData);

    let creatorId = session.id;
    const existingCreator = await prisma.user.findUnique({ where: { id: creatorId } });
    if (!existingCreator) {
      const fallbackUser = await prisma.user.findFirst({
        where: { OR: [{ email: session.email }, { role: { name: "ADMIN" } }, { isActive: true }] },
      });
      if (fallbackUser) {
        creatorId = fallbackUser.id;
      }
    }

    const quotation = await prisma.quotation.create({
      data: {
        quotationNumber,
        baseQuotationNumber: quotationNumber,
        revisionNumber: 1,
        companyBrand,
        customerName,
        customerPhone,
        customerEmail,
        customerAddress,
        ...(existingCreator ? { createdBy: { connect: { id: existingCreator.id } } } : creatorId ? { createdBy: { connect: { id: creatorId } } } : {}),
        siteName: String(body.siteName || "").trim(),
        siteLocation: String(body.siteLocation || customerAddress || "").trim(),
        siteContactPerson: body.siteContactPerson ? String(body.siteContactPerson).trim() : null,
        siteContactNumber: body.siteContactNumber ? String(body.siteContactNumber).trim() : null,
        referredBy: body.referredBy ? String(body.referredBy).trim() : null,
        quotationDate: body.quotationDate ? new Date(body.quotationDate) : new Date(),
        validUntil: body.validUntil ? new Date(body.validUntil) : null,
        referenceNumber: body.referenceNumber || null,
        salesperson: body.salesperson || session.name,
        profileColour: body.profileColour ? String(body.profileColour).trim() : null,
        remarks: body.remarks || null,
        status: body.status || "Draft",
        gstPercent:
          body.gstPercent !== undefined
            ? Number(body.gstPercent)
            : settings?.defaultGstPercent ?? 18,
        taxTreatment: body.taxTreatment || "EXCLUSIVE",
        discountType: body.discountType || "PERCENT",
        discountValue: Number(body.discountValue) || 0,
        transportCharges: Number(body.transportCharges) || 0,
        installationCharges: Number(body.installationCharges) || 0,
        otherCharges: Number(body.otherCharges) || 0,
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
        snapshotCustomerJson: JSON.stringify({
          name: customerName,
          mobile: customerPhone,
          email: customerEmail,
          billingAddress: customerAddress,
          siteName: body.siteName || "Site",
        }),
        additionalItemsJson: JSON.stringify(additionalItems),
        termsText: body.termsText || settings?.defaultTermsText || null,
        components: {
          create: compData,
        },
      },
      include: {
        customer: true,
        components: { orderBy: { sortOrder: "asc" } },
      },
    });

    await logActivity({
      userId: session.id,
      action: "CREATE",
      entityType: "QUOTATION",
      entityId: quotation.id,
      summary: `Created quotation ${quotation.quotationNumber} (${companyBrand}) for ${customerName}`,
    });

    const isFinance = canAccessQuotationProfitability(session);
    const returnQuotation: Record<string, unknown> = isFinance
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

    return NextResponse.json({ quotation: returnQuotation }, { status: 201 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("Create quotation error:", error);
    return NextResponse.json(
      { error: "Failed to create quotation", details: msg },
      { status: 500 }
    );
  }
}

