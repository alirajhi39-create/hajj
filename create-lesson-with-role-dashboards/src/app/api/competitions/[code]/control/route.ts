import { eq } from "drizzle-orm";
import { db } from "@/db";
import { competitions } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { isTeacherAuthorized } from "@/lib/teacher-auth";
import type { CompetitionQuestion as StoredCompQuestion } from "@/lib/lesson";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  if (!(await isTeacherAuthorized(req))) {
    return Response.json({ ok: false, error: "غير مصرح" }, { status: 401 });
  }

  const { code } = await context.params;
  const cleanCode = code.trim();

  try {
    await ensureDatabaseTables();
    const body = (await req.json().catch(() => ({}))) as {
      action?: "start" | "reveal" | "next" | "finish";
    };

    const compRows = await db
      .select()
      .from(competitions)
      .where(eq(competitions.code, cleanCode))
      .limit(1);
    const comp = compRows[0];
    if (!comp) {
      return Response.json({ ok: false, error: "المسابقة غير موجودة" }, { status: 404 });
    }

    const questions = (comp.questionsJson as StoredCompQuestion[]) ?? [];
    const action = body.action;

    if (action === "start") {
      await db
        .update(competitions)
        .set({
          status: "question",
          currentIndex: 0,
          questionStartedAt: new Date(),
        })
        .where(eq(competitions.id, comp.id));
    } else if (action === "reveal") {
      await db
        .update(competitions)
        .set({ status: "reveal" })
        .where(eq(competitions.id, comp.id));
    } else if (action === "next") {
      const nextIdx = comp.currentIndex + 1;
      if (nextIdx >= questions.length) {
        await db
          .update(competitions)
          .set({ status: "finished" })
          .where(eq(competitions.id, comp.id));
      } else {
        await db
          .update(competitions)
          .set({
            status: "question",
            currentIndex: nextIdx,
            questionStartedAt: new Date(),
          })
          .where(eq(competitions.id, comp.id));
      }
    } else if (action === "finish") {
      await db
        .update(competitions)
        .set({ status: "finished" })
        .where(eq(competitions.id, comp.id));
    }

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر تحديث المسابقة",
      },
      { status: 500 }
    );
  }
}
