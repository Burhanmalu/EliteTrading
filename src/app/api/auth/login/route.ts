import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  verifyPassword,
  signSessionToken,
  setSessionCookie,
  logActivity,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });

    if (!user || !user.isActive || user.deletedAt !== null) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    let permissions: string[] = [];
    try {
      permissions = JSON.parse(user.role.permissions || "[]");
    } catch {
      permissions = [];
    }

    const sessionUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      roleName: user.role.name,
      permissions,
      sessionVersion: user.sessionVersion,
    };

    const token = await signSessionToken(sessionUser);
    await setSessionCookie(token);

    await logActivity({
      userId: user.id,
      action: "LOGIN",
      entityType: "USER",
      entityId: user.id,
      summary: `${user.name} signed in`,
    });

    return NextResponse.json({ user: sessionUser });
  } catch (error) {
    const err = error as { name?: string; code?: string; message?: string };
    const isDbConnectionError =
      err?.name === "PrismaClientInitializationError" ||
      err?.code === "P1001" ||
      err?.code === "P1002" ||
      err?.code === "P1008" ||
      err?.code === "P1017" ||
      err?.code === "ECONNREFUSED" ||
      err?.code === "ETIMEDOUT";

    if (isDbConnectionError) {
      console.error("Login database connectivity error:", {
        name: err?.name,
        code: err?.code,
        message: err?.message,
      });
      return NextResponse.json(
        { error: "Database service is temporarily unavailable. Please try again shortly." },
        { status: 503 }
      );
    }

    if (err?.message?.includes("AUTH_SECRET")) {
      console.error("Login configuration error: AUTH_SECRET is missing or shorter than 16 characters in production.");
      return NextResponse.json(
        { error: "Server authentication configuration error. Please contact administrator." },
        { status: 500 }
      );
    }

    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

