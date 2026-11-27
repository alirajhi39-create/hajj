import { eq } from "drizzle-orm";
import { db } from "@/db";
import { students } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { DEFAULT_CLASSROOMS } from "@/lib/lesson";
import { isTeacherAuthorized } from "@/lib/teacher-auth";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isTeacherAuthorized(req))) {
    return Response.json({ ok: false, error: "غير مصرح" }, { status: 401 });
  }

  const { id } = await context.params;
  const studentId = Number(id);
  if (!Number.isInteger(studentId) || studentId <= 0) {
    return Response.json({ ok: false, error: "معرف غير صالح" }, { status: 400 });
  }

  try {
    await ensureDatabaseTables();
    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      classroom?: string;
    };
    const name = (body.name ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    const classroom =
      (body.classroom ?? "").trim().slice(0, 40) || DEFAULT_CLASSROOMS[0];

    if (name.length < 2) {
      return Response.json(
        { ok: false, error: "اكتب اسمًا صحيحًا (حرفان على الأقل)" },
        { status: 400 }
      );
    }

    await db
      .update(students)
      .set({ name, classroom, updatedAt: new Date() })
      .where(eq(students.id, studentId));

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر حفظ التعديل",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isTeacherAuthorized(req))) {
    return Response.json({ ok: false, error: "غير مصرح" }, { status: 401 });
  }

  const { id } = await context.params;
  const studentId = Number(id);
  if (!Number.isInteger(studentId) || studentId <= 0) {
    return Response.json({ ok: false, error: "معرف غير صالح" }, { status: 400 });
  }

  try {
    await ensureDatabaseTables();
    await db.delete(students).where(eq(students.id, studentId));
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false, error: "تعذر حذف الطالب" }, { status: 500 });
  }
}
