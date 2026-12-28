import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  requireAdmin,
  hashPassword,
  invalidateSessionCache,
  logActivity,
} from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse || !session) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();

    const target = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!target || target.deletedAt !== null) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updateData: {
      name?: string;
      email?: string;
      phone?: string | null;
      roleId?: string;
      isActive?: boolean;
      passwordHash?: string;
      sessionVersion?: { increment: number };
    } = {};

    let shouldInvalidateSession = false;

    if (body.name !== undefined) {
      const name = String(body.name || "").trim();
      if (!name) return NextResponse.json({ error: "Name cannot be empty" }, { status: 400 });
      updateData.name = name;
    }

    if (body.email !== undefined) {
      const email = String(body.email || "").trim().toLowerCase();
      if (!email) return NextResponse.json({ error: "Email cannot be empty" }, { status: 400 });
      if (email !== target.email) {
        const dup = await prisma.user.findUnique({ where: { email } });
        if (dup) {
          return NextResponse.json({ error: "Email already in use" }, { status: 409 });
        }
        updateData.email = email;
      }
    }

    if (body.phone !== undefined) {
      updateData.phone = body.phone ? String(body.phone).trim() : null;
    }

    if (body.isActive !== undefined) {
      const nextActive = Boolean(body.isActive);
      if (id === session.id && !nextActive) {
        return NextResponse.json(
          { error: "Cannot deactivate your own active Admin account" },
          { status: 400 }
        );
      }
      if (nextActive !== target.isActive) {
        updateData.isActive = nextActive;
        shouldInvalidateSession = true;
      }
    }

    if (body.roleId !== undefined || body.roleName !== undefined) {
      const reqRoleName = body.roleName ? String(body.roleName).trim().toUpperCase() : "";
      const role = reqRoleName
        ? await prisma.role.findUnique({ where: { name: reqRoleName } })
        : await prisma.role.findUnique({ where: { id: String(body.roleId) } });
      if (!role || (role.name !== "ADMIN" && role.name !== "SUPERVISOR")) {
        return NextResponse.json(
          { error: "Role must be ADMIN or SUPERVISOR" },
          { status: 400 }
        );
      }
      if (id === session.id && role.name !== "ADMIN") {
        return NextResponse.json(
          { error: "Cannot demote your own Admin account" },
          { status: 400 }
        );
      }
      if (role.id !== target.roleId) {
        updateData.roleId = role.id;
        shouldInvalidateSession = true;
      }
    }

    if (body.password !== undefined && String(body.password).length > 0) {
      const pw = String(body.password);
      if (pw.length < 6) {
        return NextResponse.json(
          { error: "Password must be at least 6 characters" },
          { status: 400 }
        );
      }
      updateData.passwordHash = await hashPassword(pw);
      shouldInvalidateSession = true;
    }

    if (shouldInvalidateSession) {
      updateData.sessionVersion = { increment: 1 };
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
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

    if (shouldInvalidateSession) {
      invalidateSessionCache(id);
    }

    await logActivity({
      userId: session.id,
      action: "UPDATE",
      entityType: "USER",
      entityId: id,
      summary: `Updated user ${updated.email} (role: ${updated.role.name}, active: ${updated.isActive})`,
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse || !session) return errorResponse;

  try {
    const { id } = await context.params;
    const target = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });

    if (!target || target.deletedAt !== null) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (id === session.id) {
      return NextResponse.json(
        { error: "Cannot delete your own Admin account" },
        { status: 400 }
      );
    }

    if (target.role?.name === "ADMIN" && target.isActive) {
      const otherActiveAdmins = await prisma.user.count({
        where: {
          id: { not: id },
          isActive: true,
          deletedAt: null,
          role: { name: "ADMIN" },
        },
      });
      if (otherActiveAdmins === 0) {
        return NextResponse.json(
          { error: "Cannot delete the last active Admin account" },
          { status: 400 }
        );
      }
    }

    await prisma.user.update({
      where: { id },
      data: {
        isActive: false,
        deletedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    });

    invalidateSessionCache(id);

    await logActivity({
      userId: session.id,
      action: "DELETE",
      entityType: "USER",
      entityId: id,
      summary: `Soft-deleted user ${target.email} (${target.role?.name || "UNKNOWN"})`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete user error:", error);
    return NextResponse.json({ error: "Failed to delete user" }, { status: 500 });
  }
}
