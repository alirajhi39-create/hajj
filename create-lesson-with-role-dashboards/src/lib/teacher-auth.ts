import crypto from "crypto";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { appSettings } from "@/db/schema";
import { ensureDatabaseTables } from "./db-init";

export const TEACHER_COOKIE_NAME = "hajj_teacher_token";
export const DEFAULT_TEACHER_PASSWORD = "1234";

function getSecret(): string {
  return (
    process.env.TEACHER_SECRET ||
    process.env.DATABASE_URL ||
    "alaroos-hajj-lesson8-secret-key"
  );
}

export async function getConfiguredTeacherPassword(): Promise<string> {
  try {
    await ensureDatabaseTables();
    const rows = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, "teacher_password"))
      .limit(1);
    const saved = rows[0]?.value as { password?: string } | undefined;
    if (saved?.password && saved.password.trim().length >= 3) {
      return saved.password.trim();
    }
  } catch {
    // fallback to env or default
  }
  return process.env.TEACHER_PASSWORD?.trim() || DEFAULT_TEACHER_PASSWORD;
}

export function createTeacherToken(): string {
  const payload = JSON.stringify({
    role: "teacher",
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
  });
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyTeacherTokenString(token?: string | null): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  if (sig.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return false;
  }
  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      role?: string;
      exp?: number;
    };
    return data.role === "teacher" && typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
}

export async function isTeacherAuthorized(req?: Request): Promise<boolean> {
  if (req) {
    const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const bearer = authHeader.slice(7).trim();
      if (verifyTeacherTokenString(bearer)) return true;
    }
  }
  try {
    const jar = await cookies();
    const cookieToken = jar.get(TEACHER_COOKIE_NAME)?.value;
    if (verifyTeacherTokenString(cookieToken)) return true;
  } catch {
    // ignore outside request context
  }
  return false;
}
