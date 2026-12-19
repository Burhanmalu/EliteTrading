import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, hasPermission, logActivity } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const search = (searchParams.get("search") || "").trim();
  const customerType = (searchParams.get("customerType") || "").trim();
  const city = (searchParams.get("city") || "").trim();
  const randomCount = Math.min(50, Math.max(0, Number(searchParams.get("random") || 0)));
  const selectedId = (searchParams.get("selectedId") || "").trim();
  const sortBy = searchParams.get("sortBy") || "createdAt";
  const sortDir = searchParams.get("sortDir") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || 10)));

  if (randomCount > 0 && !search) {
    const allIds = await prisma.customer.findMany({
      select: { id: true },
    });
    // Fisher-Yates shuffle for unbiased random selection without duplicates
    for (let i = allIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allIds[i], allIds[j]] = [allIds[j], allIds[i]];
    }
    const pickedIds = allIds.slice(0, randomCount).map((c) => c.id);

    const [items, selectedCustomer] = await Promise.all([
      pickedIds.length > 0
        ? prisma.customer.findMany({
            where: { id: { in: pickedIds } },
            include: { _count: { select: { projects: true, quotations: true } } },
          })
        : Promise.resolve([]),
      selectedId
        ? prisma.customer.findUnique({
            where: { id: selectedId },
            include: { _count: { select: { projects: true, quotations: true } } },
          })
        : Promise.resolve(null),
    ]);

    return NextResponse.json({
      items,
      selectedCustomer,
      total: allIds.length,
      page: 1,
      pageSize: items.length,
      totalPages: 1,
    });
  }

  const where: Record<string, unknown> = {};
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { customerCode: { contains: search, mode: "insensitive" } },
      { contactPerson: { contains: search, mode: "insensitive" } },
      { mobile: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { city: { contains: search, mode: "insensitive" } },
    ];
  }
  if (customerType && customerType !== "ALL") {
    where.customerType = customerType;
  }
  if (city && city !== "ALL") {
    where.city = city;
  }

  const allowedSort: Record<string, string> = {
    name: "name",
    customerCode: "customerCode",
    createdAt: "createdAt",
    city: "city",
  };
  const orderField = allowedSort[sortBy] || "createdAt";

  const [total, items] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      include: {
        _count: { select: { projects: true, quotations: true } },
      },
      orderBy: { [orderField]: sortDir },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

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
  if (!hasPermission(session, "customers:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const contactPerson = String(body.contactPerson || "").trim() || name;
    const mobile = String(body.mobile || "").trim();
    const billingAddress = String(body.billingAddress || "").trim();

    if (!name || !mobile || !billingAddress) {
      return NextResponse.json(
        { error: "Name, Mobile, and Address are required" },
        { status: 400 }
      );
    }

    const count = await prisma.customer.count();
    const customerCode = `CUST-${String(count + 1).padStart(4, "0")}`;

    const customer = await prisma.customer.create({
      data: {
        customerCode,
        name,
        contactPerson,
        mobile,
        alternateNumber: body.alternateNumber || null,
        email: body.email || null,
        billingAddress,
        city: body.city || null,
        state: body.state || null,
        gstNumber: body.gstNumber || null,
        customerType: body.customerType || "Residential",
        remarks: body.remarks || null,
      },
    });

    await logActivity({
      userId: session.id,
      action: "CREATE",
      entityType: "CUSTOMER",
      entityId: customer.id,
      summary: `Added customer ${customer.name} (${customer.customerCode})`,
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    console.error("Create customer error:", error);
    return NextResponse.json({ error: "Failed to create customer" }, { status: 500 });
  }
}

