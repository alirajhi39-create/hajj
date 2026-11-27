import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, students } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { DEFAULT_CLASSROOMS, MAX_TOTAL_SCORE } from "@/lib/lesson";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await ensureDatabaseTables();
    const url = new URL(req.url);
    const classroom = url.searchParams.get("classroom")?.trim() ?? "";

    const rows = classroom
      ? await db
          .select({ id: students.id, name: students.name, classroom: students.classroom })
          .from(students)
          .where(eq(students.classroom, classroom))
          .orderBy(asc(students.name))
      : await db
          .select({ id: students.id, name: students.name, classroom: students.classroom })
          .from(students)
          .orderBy(asc(students.name));

    return Response.json({ ok: true, roster: rows });
  } catch {
    return Response.json({ ok: true, roster: [] });
  }
}

export async function POST(req: Request) {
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
        { ok: false, error: "اكتب اسم الطالب (حرفان على الأقل)" },
        { status: 400 }
      );
    }

    const existing = await db
      .select()
      .from(students)
      .where(and(eq(students.name, name), eq(students.classroom, classroom)))
      .limit(1);

    let studentId: number;
    if (existing[0]) {
      studentId = existing[0].id;
      await db
        .update(students)
        .set({ updatedAt: new Date() })
        .where(eq(students.id, studentId));
    } else {
      const inserted = await db
        .insert(students)
        .values({
          name,
          classroom,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning({ id: students.id });
      studentId = inserted[0].id;
    }

    const createdAttempt = await db
      .insert(attempts)
      .values({
        studentId,
        score: 0,
        maxScore: MAX_TOTAL_SCORE,
        startedAt: new Date(),
      })
      .returning({ id: attempts.id });

    return Response.json({
      ok: true,
      studentId,
      attemptId: createdAttempt[0].id,
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر بدء المحاولة",
      },
      { status: 500 }
    );
  }
}
