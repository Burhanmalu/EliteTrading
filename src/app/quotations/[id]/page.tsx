import React, { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/require-auth";
import { canAccessQuotationProfitability } from "@/lib/auth";
import { getCompanyProfileByBrand } from "@/lib/company-profiles";
import { ErpShell } from "@/components/ErpShell";
import { QuotationViewClient } from "@/components/QuotationViewClient";

export const dynamic = "force-dynamic";

export default async function QuotationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireSession();
  const { id } = await params;

  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: {
      customer: true,
      components: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!quotation) notFound();

  const [revisions, companyData] = await Promise.all([
    prisma.quotation.findMany({
      where: { baseQuotationNumber: quotation.baseQuotationNumber },
      select: {
        id: true,
        quotationNumber: true,
        revisionNumber: true,
        status: true,
        grandTotal: true,
      },
      orderBy: { revisionNumber: "desc" },
    }),
    getCompanyProfileByBrand(quotation.companyBrand),
  ]);

  const isFinance = canAccessQuotationProfitability(user);
  const sanitizedQuotation = JSON.parse(JSON.stringify(quotation)) as Record<string, unknown> & {
    components: Array<Record<string, unknown>>;
  };
  if (!isFinance) {
    delete sanitizedQuotation.totalPurchaseCost;
    delete sanitizedQuotation.totalGrossProfit;
    delete sanitizedQuotation.overallProfitMargin;
    sanitizedQuotation.components = sanitizedQuotation.components.map((c) => {
      const cCopy = { ...c };
      delete cCopy.purchasePrice;
      return cCopy;
    });
  }

  return (
    <ErpShell user={user}>
      <Suspense fallback={<div className="p-6 text-[#73786D]">Loading quotation...</div>}>
        <QuotationViewClient
          quotation={
            sanitizedQuotation as unknown as React.ComponentProps<
              typeof QuotationViewClient
            >["quotation"]
          }
          company={JSON.parse(JSON.stringify(companyData))}
          revisions={JSON.parse(JSON.stringify(revisions))}
        />
      </Suspense>
    </ErpShell>
  );
}

