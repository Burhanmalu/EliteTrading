import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (!q || q.length < 2) {
    return NextResponse.json({ quotations: [] });
  }

  const quotations = await prisma.quotation.findMany({
    where: {
      OR: [
        { quotationNumber: { contains: q, mode: "insensitive" } },
        { customerName: { contains: q, mode: "insensitive" } },
        { customer: { name: { contains: q, mode: "insensitive" } } },
      ],
    },
    take: 8,
    select: {
      id: true,
      quotationNumber: true,
      status: true,
      grandTotal: true,
      customerName: true,
      customer: { select: { name: true } },
    },
    orderBy: { quotationDate: "desc" },
  });

  return NextResponse.json({ quotations });
}
