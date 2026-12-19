import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, hasPermission, logActivity } from "@/lib/auth";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session, "quotations:write")) {
    return NextResponse.json({ error: "Forbidden: insufficient permissions" }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));

    const quote = await prisma.quotation.findUnique({
      where: { id },
      include: { customer: true },
    });

    if (!quote) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    const updatedQuotation = await prisma.quotation.update({
      where: { id: quote.id },
      data: {
        status: "Approved",
        approvalDate: new Date(),
        approvedByCustomer: body.approvedBy?.trim() || session.name || "Admin",
        approvalRemarks: body.approvalRemarks?.trim() || `Approved by ${session.name || "Admin"}`,
      },
      include: {
        customer: true,
      },
    });

    await logActivity({
      userId: session.id,
      action: "APPROVE",
      entityType: "QUOTATION",
      entityId: quote.id,
      summary: `Approved quotation ${quote.quotationNumber}`,
    });

    return NextResponse.json({
      success: true,
      quotation: updatedQuotation,
    });
  } catch (error) {
    console.error("Approve quotation error:", error);
    return NextResponse.json({ error: "Failed to approve quotation" }, { status: 500 });
  }
}
