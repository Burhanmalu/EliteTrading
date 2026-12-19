import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

// Read-only customer helper preserved for Quotation customer details & WhatsApp sharing
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const customer = await prisma.customer.findUnique({
    where: { id },
    select: {
      id: true,
      customerCode: true,
      name: true,
      contactPerson: true,
      mobile: true,
      alternateNumber: true,
      email: true,
      billingAddress: true,
      city: true,
      state: true,
      gstNumber: true,
      customerType: true,
    },
  });

  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  return NextResponse.json({ customer });
}
