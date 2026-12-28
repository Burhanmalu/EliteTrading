import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, hashPassword, logActivity } from "@/lib/auth";
import { getAllCompanyProfiles, normalizeCompanyBrand } from "@/lib/company-profiles";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (session.roleName !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Ensure the two required roles (ADMIN and SUPERVISOR) exist
    await prisma.role.upsert({
      where: { name: "SUPERVISOR" },
      update: {
        description: "Quotation module access (including Purchase Price & Profitability; no Finance or Settings)",
        permissions: JSON.stringify(["quotations:read", "quotations:write", "quotations:delete"]),
      },
      create: {
        name: "SUPERVISOR",
        description: "Quotation module access (including Purchase Price & Profitability; no Finance or Settings)",
        permissions: JSON.stringify(["quotations:read", "quotations:write", "quotations:delete"]),
      },
    });

    const [companies, categories, brands, masterOptions, terms, roles, users] =
      await Promise.all([
        getAllCompanyProfiles(),
        prisma.productCategory.findMany({ orderBy: { sortOrder: "asc" } }),
        prisma.brand.findMany({ orderBy: { name: "asc" } }),
        prisma.masterOption.findMany({ orderBy: [{ optionType: "asc" }, { sortOrder: "asc" }] }),
        prisma.quotationTerm.findMany({ orderBy: { sortOrder: "asc" } }),
        prisma.role.findMany({
          where: { name: { in: ["ADMIN", "SUPERVISOR"] } },
          orderBy: { name: "asc" },
        }),
        prisma.user.findMany({
          where: { deletedAt: null },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            isActive: true,
            roleId: true,
            createdAt: true,
            updatedAt: true,
            role: { select: { name: true } },
          },
          orderBy: { createdAt: "asc" },
        }),
      ]);

    return NextResponse.json({
      company: companies.ELITE_TRADING,
      companies,
      categories: categories || [],
      brands: brands || [],
      masterOptions: masterOptions || [],
      terms: terms || [],
      roles: roles || [],
      users: users || [],
    });
  } catch (error) {
    console.error("Settings GET error:", error);
    return NextResponse.json(
      {
        error: "Failed to load settings",
        company: {},
        categories: [],
        brands: [],
        masterOptions: [],
        terms: [],
        roles: [],
        users: [],
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.roleName !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { action } = body;

    if (action === "UPDATE_COMPANY") {
      const companyKey = normalizeCompanyBrand(body.companyKey || body.data?.companyKey);
      const targetId = companyKey === "NATIONAL" ? "NATIONAL" : "default";
      const d = body.data || {};
      const payload = {
        companyKey,
        companyName: String(d.companyName || (companyKey === "NATIONAL" ? "National" : "EliteTrading")),
        tagline: String(d.tagline || ""),
        website: String(d.website || ""),
        email: String(d.email || ""),
        phone: String(d.phone || ""),
        address: String(d.address || ""),
        gstNumber: String(d.gstNumber || ""),
        panNumber: String(d.panNumber || ""),
        logoUrl: d.logoUrl || null,
        defaultGstPercent: Number(d.defaultGstPercent ?? 18),
        quotationPrefix: String(d.quotationPrefix || (companyKey === "NATIONAL" ? "NAT" : "ET")).trim(),
        quotationNumberFormat: String(d.quotationNumberFormat || "{PREFIX}-{YEAR}-{SEQ}").trim(),
        defaultTermsText: d.defaultTermsText || null,
        bankName: d.bankName || null,
        bankAccountNumber: d.bankAccountNumber || null,
        bankIfsc: d.bankIfsc || null,
        branchName: d.branchName || null,
        pdfHeaderLogoUrl: d.pdfHeaderLogoUrl || null,
        pdfCompanyName: d.pdfCompanyName || null,
        pdfCompanyAddress: d.pdfCompanyAddress || null,
        pdfFooterText: d.pdfFooterText || null,
        authorizedSignatory: d.authorizedSignatory || null,
        signatureImageUrl: d.signatureImageUrl || null,
        stampImageUrl: d.stampImageUrl || null,
        pdfPrimaryColor: String(d.pdfPrimaryColor || (companyKey === "NATIONAL" ? "#1E3A5F" : "#5D7043")),
      };

      const company = await prisma.companySetting.upsert({
        where: { id: targetId },
        update: payload,
        create: {
          id: targetId,
          ...payload,
        },
      });
      await logActivity({
        userId: session.id,
        action: "UPDATE",
        entityType: "SETTINGS",
        summary: `Updated ${company.companyName} (${companyKey}) company settings`,
      });
      return NextResponse.json({ company, companyKey });
    }

    if (action === "CREATE_CATEGORY") {
      const name = String(body.data.name || "").trim();
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const category = await prisma.productCategory.create({
        data: {
          name,
          slug,
          description: body.data.description || null,
          showUpvcFields: Boolean(body.data.showUpvcFields),
          sortOrder: Number(body.data.sortOrder) || 10,
        },
      });
      return NextResponse.json({ category }, { status: 201 });
    }

    if (action === "DELETE_CATEGORY") {
      await prisma.productCategory.delete({ where: { id: body.id } });
      return NextResponse.json({ ok: true });
    }

    if (action === "CREATE_BRAND") {
      const name = String(body.data.name || "").trim();
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const brand = await prisma.brand.create({
        data: { name, slug, description: body.data.description || null },
      });
      return NextResponse.json({ brand }, { status: 201 });
    }

    if (action === "DELETE_BRAND") {
      await prisma.brand.delete({ where: { id: body.id } });
      return NextResponse.json({ ok: true });
    }

    if (action === "CREATE_OPTION") {
      const option = await prisma.masterOption.create({
        data: {
          optionType: body.data.optionType,
          name: body.data.name,
          categoryScope: body.data.categoryScope || "ALL",
          extraRate: Number(body.data.extraRate) || 0,
        },
      });
      return NextResponse.json({ option }, { status: 201 });
    }

    if (action === "DELETE_OPTION") {
      await prisma.masterOption.delete({ where: { id: body.id } });
      return NextResponse.json({ ok: true });
    }

    if (action === "CREATE_TERM") {
      const term = await prisma.quotationTerm.create({
        data: {
          title: body.data.title,
          content: body.data.content,
          sortOrder: Number(body.data.sortOrder) || 1,
        },
      });
      return NextResponse.json({ term }, { status: 201 });
    }

    if (action === "DELETE_TERM") {
      await prisma.quotationTerm.delete({ where: { id: body.id } });
      return NextResponse.json({ ok: true });
    }

    if (action === "CREATE_USER") {
      const passwordHash = await hashPassword(body.data.password || "Elite@123");
      const user = await prisma.user.create({
        data: {
          name: body.data.name,
          email: String(body.data.email).toLowerCase(),
          phone: body.data.phone || null,
          roleId: body.data.roleId,
          passwordHash,
        },
        select: { id: true, name: true, email: true, roleId: true },
      });
      return NextResponse.json({ user }, { status: 201 });
    }

    if (action === "DEACTIVATE_USER" || action === "DELETE_USER") {
      const targetUserId = body.id;
      if (targetUserId === session.id) {
        return NextResponse.json({ error: "Cannot remove current logged in user" }, { status: 400 });
      }
      const updated = await prisma.user.update({
        where: { id: targetUserId },
        data: {
          isActive: false,
          passwordHash: "$2a$10$REVOKED.ACCESS.ACCOUNT.DISABLED.NO.LOGIN.ALLOWED",
        },
      });
      await logActivity({
        userId: session.id,
        action: "UPDATE",
        entityType: "USER",
        summary: `Revoked access for user ${updated.email}`,
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error("Settings error:", error);
    return NextResponse.json({ error: "Failed to save setting" }, { status: 500 });
  }
}

