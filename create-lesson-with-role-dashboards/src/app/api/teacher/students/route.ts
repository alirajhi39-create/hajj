import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, students } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { DEFAULT_CLASSROOMS } from "@/lib/lesson";
import { isTeacherAuthorized } from "@/lib/teacher-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await isTeacherAuthorized(req))) {
    return Response.json({ ok: false, error: "غير مصرح" }, { status: 401 });
  }

  try {
    await ensureDatabaseTables();
    const body = (await req.json().catch(() => ({}))) as {
      names?: string[] | string;
      classroom?: string;
    };

    const classroom =
      (body.classroom ?? "").trim().slice(0, 40) || DEFAULT_CLASSROOMS[0];

    const rawList = Array.isArray(body.names)
      ? body.names
      : typeof body.names === "string"
        ? body.names.split(/[\n،,;]+/)
        : [];

    const cleaned = rawList
      .map((n) => (typeof n === "string" ? n.trim().replace(/\s+/g, " ") : ""))
      .filter((n) => n.length >= 2)
      .slice(0, 100);

    if (cleaned.length === 0) {
      return Response.json(
        { ok: false, error: "اكتب اسم طالب واحد على الأقل" },
        { status: 400 }
      );
    }

    let added = 0;
    for (const name of cleaned) {
      const exists = await db
        .select({ id: students.id })
        .from(students)
        .where(and(eq(students.name, name), eq(students.classroom, classroom)))
        .limit(1);
      if (!exists[0]) {
        await db.insert(students).values({
          name: name.slice(0, 60),
          classroom,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        added++;
      }
    }

    return Response.json({ ok: true, added });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر إضافة الطلاب",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  if (!(await isTeacherAuthorized(req))) {
    return Response.json({ ok: false, error: "غير مصرح" }, { status: 401 });
  }

  try {
    await ensureDatabaseTables();
    const url = new URL(req.url);
    const mode = url.searchParams.get("mode") ?? "attempts";
    if (mode === "all") {
      await db.delete(students);
    } else {
      await db.delete(attempts);
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false, error: "تعذر مسح السجلات" }, { status: 500 });
  }
}
