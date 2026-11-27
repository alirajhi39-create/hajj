import { cookies } from "next/headers";
import {
  TEACHER_COOKIE_NAME,
  createTeacherToken,
  getConfiguredTeacherPassword,
} from "@/lib/teacher-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { password?: string };
    const entered = (body.password ?? "").trim();
    const expected = await getConfiguredTeacherPassword();

    if (!entered || entered !== expected) {
      return Response.json(
        { ok: false, error: "كلمة المرور غير صحيحة" },
        { status: 401 }
      );
    }

    const token = createTeacherToken();
    const jar = await cookies();
    jar.set(TEACHER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });

    return Response.json({ ok: true, token });
  } catch {
    return Response.json(
      { ok: false, error: "تعذر التحقق من كلمة المرور" },
      { status: 500 }
    );
  }
}
