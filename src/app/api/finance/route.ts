import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, canAccessFinance } from "@/lib/auth";
import { normalizeCompanyBrand } from "@/lib/company-profiles";

export interface FinanceSummaryMetrics {
  totalQuotations: number;
  totalQuotationValue: number;
  totalGrandTotal: number;
  totalPurchasePrice: number;
  totalExpectedProfit: number;
  overallProfitMargin: number;
  averageQuotationValue: number;
}

function computeSummary(
  rows: Array<{
    quotationValue: number;
    grandTotal: number;
    purchasePrice: number;
  }>
): FinanceSummaryMetrics {
  const totalQuotations = rows.length;
  const totalQuotationValue = Number(
    rows.reduce((s, r) => s + r.quotationValue, 0).toFixed(2)
  );
  const totalGrandTotal = Number(
    rows.reduce((s, r) => s + r.grandTotal, 0).toFixed(2)
  );
  const totalPurchasePrice = Number(
    rows.reduce((s, r) => s + r.purchasePrice, 0).toFixed(2)
  );
  const totalExpectedProfit = Number(
    (totalQuotationValue - totalPurchasePrice).toFixed(2)
  );
  const overallProfitMargin =
    totalQuotationValue > 0
      ? Number(((totalExpectedProfit / totalQuotationValue) * 100).toFixed(2))
      : 0;
  const averageQuotationValue =
    totalQuotations > 0
      ? Number((totalQuotationValue / totalQuotations).toFixed(2))
      : 0;

  return {
    totalQuotations,
    totalQuotationValue,
    totalGrandTotal,
    totalPurchasePrice,
    totalExpectedProfit,
    overallProfitMargin,
    averageQuotationValue,
  };
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canAccessFinance(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const sp = req.nextUrl.searchParams;
    const companyFilter = (sp.get("company") || "COMBINED").toUpperCase();
    const statusFilter = (sp.get("status") || "ALL").trim();
    const dateFrom = sp.get("dateFrom")?.trim() || "";
    const dateTo = sp.get("dateTo")?.trim() || "";
    const search = (sp.get("search") || "").trim().toLowerCase();

    const allQuotes = await prisma.quotation.findMany({
      select: {
        id: true,
        quotationNumber: true,
        baseQuotationNumber: true,
        revisionNumber: true,
        companyBrand: true,
        customerName: true,
        customer: { select: { name: true } },
        quotationDate: true,
        status: true,
        subtotal: true,
        grandTotal: true,
        totalPurchaseCost: true,
        totalGrossProfit: true,
        overallProfitMargin: true,
      },
      orderBy: [{ quotationDate: "desc" }, { revisionNumber: "desc" }],
    });

    // Deduplicate revisions: for each baseQuotationNumber, keep only the latest revision
    const latestByBase = new Map<
      string,
      { quote: (typeof allQuotes)[number]; revisionCount: number }
    >();
    for (const q of allQuotes) {
      const baseKey = (q.baseQuotationNumber || q.quotationNumber).trim();
      const existing = latestByBase.get(baseKey);
      if (!existing) {
        latestByBase.set(baseKey, { quote: q, revisionCount: 1 });
      } else {
        existing.revisionCount += 1;
        if (q.revisionNumber > existing.quote.revisionNumber) {
          existing.quote = q;
        }
      }
    }

    const deduplicated = Array.from(latestByBase.values()).map(
      ({ quote: q, revisionCount }) => {
        const companyBrand = normalizeCompanyBrand(q.companyBrand);
        const quotationValue = Number((Number(q.subtotal) || 0).toFixed(2));
        const grandTotal = Number((Number(q.grandTotal) || 0).toFixed(2));
        const purchasePrice = Number((Number(q.totalPurchaseCost) || 0).toFixed(2));
        const expectedProfit = Number((quotationValue - purchasePrice).toFixed(2));
        const profitMargin =
          quotationValue > 0
            ? Number(((expectedProfit / quotationValue) * 100).toFixed(2))
            : 0;

        return {
          id: q.id,
          quotationNumber: q.quotationNumber,
          baseQuotationNumber: q.baseQuotationNumber || q.quotationNumber,
          revisionNumber: q.revisionNumber,
          revisionCount,
          quotationDate: q.quotationDate.toISOString(),
          customerName: q.customerName || q.customer?.name || "Direct Customer",
          companyBrand,
          quotationValue,
          grandTotal,
          purchasePrice,
          expectedProfit,
          profitMargin,
          status: q.status,
        };
      }
    );

    // Apply shared filters (date, status, search) BEFORE splitting by company
    const dateFromMs = dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).getTime() : null;
    const dateToMs = dateTo ? new Date(`${dateTo}T23:59:59.999Z`).getTime() : null;

    const commonFiltered = deduplicated.filter((row) => {
      if (statusFilter && statusFilter !== "ALL") {
        if (row.status.toLowerCase() !== statusFilter.toLowerCase()) return false;
      }
      if (dateFromMs !== null || dateToMs !== null) {
        const rowMs = new Date(row.quotationDate).getTime();
        if (dateFromMs !== null && rowMs < dateFromMs) return false;
        if (dateToMs !== null && rowMs > dateToMs) return false;
      }
      if (search) {
        const hay = `${row.quotationNumber} ${row.customerName}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const eliteRows = commonFiltered.filter((r) => r.companyBrand === "ELITE_TRADING");
    const nationalRows = commonFiltered.filter((r) => r.companyBrand === "NATIONAL");

    const activeRows =
      companyFilter === "ELITE_TRADING"
        ? eliteRows
        : companyFilter === "NATIONAL"
        ? nationalRows
        : commonFiltered;

    const summary = computeSummary(activeRows);

    return NextResponse.json({
      company: companyFilter,
      summary,
      breakdown: {
        combined: computeSummary(commonFiltered),
        eliteTrading: computeSummary(eliteRows),
        national: computeSummary(nationalRows),
      },
      rows: activeRows,
      totalRecordsBeforeDeduplication: allQuotes.length,
      deduplicatedCount: deduplicated.length,
    });
  } catch (error) {
    console.error("Finance API error:", error);
    return NextResponse.json(
      { error: "Failed to load finance analytics" },
      { status: 500 }
    );
  }
}
