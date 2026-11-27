import { cookies } from "next/headers";
import { TEACHER_COOKIE_NAME } from "@/lib/teacher-auth";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const jar = await cookies();
    jar.delete(TEACHER_COOKIE_NAME);
  } catch {
    // ignore
  }
  return Response.json({ ok: true });
}
