import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, logActivity } from "@/lib/auth";
import { getCompanyProfileByBrand } from "@/lib/company-profiles";
import { generateQuotationPdfBuffer } from "@/lib/pdf-quotation";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: {
      customer: true,
      components: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!quotation) {
    return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
  }

  const companyData = await getCompanyProfileByBrand(quotation.companyBrand);
  const buffer = await generateQuotationPdfBuffer(quotation, companyData);

  await logActivity({
    userId: session.id,
    action: "PDF_EXPORT",
    entityType: "QUOTATION",
    entityId: quotation.id,
    summary: `Exported PDF for ${quotation.quotationNumber} (${quotation.companyBrand})`,
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${quotation.quotationNumber}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
