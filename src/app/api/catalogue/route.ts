import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAllCompanyProfiles } from "@/lib/company-profiles";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [companies, categories, brands, products, masterOptions, referredRows] = await Promise.all([
    getAllCompanyProfiles(),
    prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.brand.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      include: {
        category: true,
        brand: true,
        images: { orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] },
        specifications: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.masterOption.findMany({
      where: { isActive: true },
      orderBy: [{ optionType: "asc" }, { sortOrder: "asc" }],
    }),
    prisma.quotation.findMany({
      where: { referredBy: { not: null } },
      select: { referredBy: true },
      distinct: ["referredBy"],
      orderBy: { referredBy: "asc" },
    }),
  ]);

  const referredSet = new Set<string>();
  for (const mo of masterOptions) {
    if (mo.optionType === "REFERRED_BY" && mo.name.trim()) {
      referredSet.add(mo.name.trim());
    }
  }
  for (const row of referredRows) {
    if (row.referredBy && row.referredBy.trim()) {
      referredSet.add(row.referredBy.trim());
    }
  }

  return NextResponse.json({
    companies,
    categories,
    brands,
    products,
    masterOptions,
    referredByOptions: Array.from(referredSet).sort((a, b) => a.localeCompare(b)),
  });
}

