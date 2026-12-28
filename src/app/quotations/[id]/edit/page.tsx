import React, { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/require-auth";
import { canAccessQuotationProfitability } from "@/lib/auth";
import { ErpShell } from "@/components/ErpShell";
import { QuotationBuilder } from "@/components/QuotationBuilder";

export default async function EditQuotationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireSession();
  const { id } = await params;

  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: { components: { orderBy: { sortOrder: "asc" } } },
  });

  if (!quotation) notFound();

  const isFinance = canAccessQuotationProfitability(user);
  const serialized = JSON.parse(JSON.stringify(quotation)) as Record<string, unknown> & {
    components: Array<Record<string, unknown>>;
  };
  if (!isFinance) {
    delete serialized.totalPurchaseCost;
    delete serialized.totalGrossProfit;
    delete serialized.overallProfitMargin;
    serialized.components = serialized.components.map((c) => {
      const cCopy = { ...c };
      delete cCopy.purchasePrice;
      return cCopy;
    });
  }

  return (
    <ErpShell user={user}>
      <Suspense fallback={<div className="p-6 text-[#73786D]">Loading builder...</div>}>
        <QuotationBuilder
          quotationId={id}
          initialQuotation={serialized}
          defaultSalesperson={user.name}
          canFinance={isFinance}
        />
      </Suspense>
    </ErpShell>
  );
}

