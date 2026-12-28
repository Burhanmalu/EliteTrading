import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, hashPassword, logActivity } from "@/lib/auth";

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  // Ensure the two allowed roles (ADMIN and SUPERVISOR) exist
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

  const [roles, users] = await Promise.all([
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
        role: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return NextResponse.json({ roles, users });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse || !session) return errorResponse;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const phone = body.phone ? String(body.phone).trim() : null;
    const requestedRole = String(body.roleName || "").trim().toUpperCase();
    const roleIdInput = body.roleId ? String(body.roleId).trim() : "";

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Full name, email, and password are required" },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "A user with this email already exists" },
        { status: 409 }
      );
    }

    let role = null;
    if (requestedRole === "ADMIN" || requestedRole === "SUPERVISOR") {
      role = await prisma.role.findUnique({ where: { name: requestedRole } });
    } else if (roleIdInput) {
      role = await prisma.role.findUnique({ where: { id: roleIdInput } });
    }
    if (!role || (role.name !== "ADMIN" && role.name !== "SUPERVISOR")) {
      return NextResponse.json(
        { error: "Role must be ADMIN or SUPERVISOR" },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const created = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        passwordHash,
        roleId: role.id,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        roleId: true,
        createdAt: true,
        updatedAt: true,
        role: { select: { id: true, name: true } },
      },
    });

    await logActivity({
      userId: session.id,
      action: "CREATE",
      entityType: "USER",
      entityId: created.id,
      summary: `Created ${role.name} user ${created.email}`,
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    console.error("Create user error:", error);
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 });
  }
}
