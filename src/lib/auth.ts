import { cache } from "react";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

const COOKIE_NAME = "elitetrading_session";

function getAuthSecretBytes(): Uint8Array {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (secret && secret.trim().length >= 16) {
    return new TextEncoder().encode(secret.trim());
  }
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error("AUTH_SECRET environment variable must be set (min 16 chars) in production.");
  }
  return new TextEncoder().encode("dev-only-elitetrading-session-secret");
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  roleName: string;
  permissions: string[];
  sessionVersion?: number;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    sub: user.id,
    name: user.name,
    email: user.email,
    roleName: user.roleName,
    permissions: user.permissions,
    sv: user.sessionVersion ?? 1,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getAuthSecretBytes());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecretBytes());
    if (!payload.sub) return null;
    return {
      id: String(payload.sub),
      name: String(payload.name || ""),
      email: String(payload.email || ""),
      roleName: String(payload.roleName || "SUPERVISOR"),
      permissions: Array.isArray(payload.permissions)
        ? payload.permissions.map(String)
        : [],
      sessionVersion: payload.sv !== undefined ? Number(payload.sv) : undefined,
    };
  } catch {
    return null;
  }
}

const SESSION_CACHE_TTL_MS = 30_000;
const globalForAuth = globalThis as unknown as {
  sessionUserCache: Map<string, { user: SessionUser; expiresAt: number }> | undefined;
  inflightSessionLookups: Map<string, Promise<SessionUser | null>> | undefined;
};
const sessionUserCache =
  globalForAuth.sessionUserCache ?? new Map<string, { user: SessionUser; expiresAt: number }>();
const inflightSessionLookups =
  globalForAuth.inflightSessionLookups ?? new Map<string, Promise<SessionUser | null>>();
if (process.env.NODE_ENV !== "production") {
  globalForAuth.sessionUserCache = sessionUserCache;
  globalForAuth.inflightSessionLookups = inflightSessionLookups;
}

export function invalidateSessionCache(userId?: string) {
  if (userId) {
    sessionUserCache.delete(userId);
  } else {
    sessionUserCache.clear();
  }
}

async function fetchVerifiedSessionUser(user: SessionUser): Promise<SessionUser | null> {
  const cached = sessionUserCache.get(user.id);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }

  const existingInflight = inflightSessionLookups.get(user.id);
  if (existingInflight) {
    return existingInflight;
  }

  const lookupPromise = (async (): Promise<SessionUser | null> => {
    try {
      let dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          deletedAt: true,
          sessionVersion: true,
          role: { select: { name: true, permissions: true } },
        },
      });

      if (!dbUser && user.email) {
        dbUser = await prisma.user.findUnique({
          where: { email: user.email },
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
            deletedAt: true,
            sessionVersion: true,
            role: { select: { name: true, permissions: true } },
          },
        });
      }

      if (
        !dbUser ||
        !dbUser.isActive ||
        dbUser.deletedAt !== null ||
        (user.sessionVersion !== undefined && dbUser.sessionVersion !== user.sessionVersion)
      ) {
        sessionUserCache.delete(user.id);
        return null;
      }

      let permissions: string[] = [];
      try {
        permissions = JSON.parse(dbUser.role?.permissions || "[]");
      } catch {
        permissions = user.permissions;
      }

      const verified: SessionUser = {
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        roleName: dbUser.role?.name || user.roleName,
        permissions,
        sessionVersion: dbUser.sessionVersion,
      };

      sessionUserCache.set(user.id, {
        user: verified,
        expiresAt: Date.now() + SESSION_CACHE_TTL_MS,
      });

      return verified;
    } catch (err) {
      const e = err as { name?: string; code?: string; message?: string };
      console.error("Error verifying user in getSession:", {
        name: e?.name,
        code: e?.code,
        message: e?.message,
      });
      // JWT signature was already verified; fall back to JWT claims on transient DB connectivity errors
      return user;
    } finally {
      inflightSessionLookups.delete(user.id);
    }
  })();

  inflightSessionLookups.set(user.id, lookupPromise);
  return lookupPromise;
}

export const getSession = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const user = await verifySessionToken(token);
  if (!user) return null;

  return fetchVerifiedSessionUser(user);
});

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.COOKIE_SECURE === "true" || process.env.VERCEL === "1",
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    const user = await verifySessionToken(token);
    if (user) {
      sessionUserCache.delete(user.id);
    }
  }
  cookieStore.delete(COOKIE_NAME);
}

export function isAdmin(user: SessionUser | null): boolean {
  return user?.roleName === "ADMIN";
}

export function isSupervisor(user: SessionUser | null): boolean {
  return user?.roleName === "SUPERVISOR";
}

const SUPERVISOR_ALLOWED_PERMISSIONS = new Set([
  "quotations:read",
  "quotations:write",
  "quotations:delete",
]);

export function hasPermission(user: SessionUser | null, perm: string): boolean {
  if (!user) return false;
  if (user.roleName === "ADMIN" || user.permissions.includes("*")) return true;
  if (user.roleName === "SUPERVISOR") {
    return SUPERVISOR_ALLOWED_PERMISSIONS.has(perm);
  }
  return user.permissions.includes(perm);
}

export function canAccessFinance(user: SessionUser | null): boolean {
  if (!user) return false;
  if (user.roleName === "SUPERVISOR") return false;
  if (
    user.roleName === "ADMIN" ||
    user.roleName === "FINANCE" ||
    user.permissions.includes("*") ||
    user.permissions.includes("finance:read") ||
    user.permissions.includes("finance:manage")
  ) {
    return true;
  }
  return false;
}

export function canAccessQuotationProfitability(user: SessionUser | null): boolean {
  if (!user) return false;
  return user.roleName === "ADMIN" || user.roleName === "SUPERVISOR" || canAccessFinance(user);
}

export type AuthCheckResult =
  | { session: SessionUser; errorResponse: null }
  | { session: null; errorResponse: Response };

export async function requireAuth(): Promise<AuthCheckResult> {
  const session = await getSession();
  if (!session) {
    return {
      session: null,
      errorResponse: Response.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { session, errorResponse: null };
}

export async function requireRole(allowedRoles: string[]): Promise<AuthCheckResult> {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth;
  if (!allowedRoles.includes(auth.session.roleName)) {
    return {
      session: null,
      errorResponse: Response.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { session: auth.session, errorResponse: null };
}

export async function requireAdmin(): Promise<AuthCheckResult> {
  return requireRole(["ADMIN"]);
}

export async function logActivity(params: {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        userId: params.userId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        summary: params.summary,
      },
    });
  } catch (err) {
    console.error("Failed to log activity:", err);
  }
}

