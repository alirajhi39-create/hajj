import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  competitionAnswers,
  competitionPlayers,
  competitions,
} from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import type { CompetitionQuestion as StoredCompQuestion } from "@/lib/lesson";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const cleanCode = code.trim();

  try {
    await ensureDatabaseTables();
    const body = (await req.json().catch(() => ({}))) as {
      playerId?: number;
      optionIndex?: number;
    };
    const playerId = Number(body.playerId ?? 0);
    const optionIndex = Number(body.optionIndex ?? -1);

    if (!Number.isInteger(playerId) || playerId <= 0 || optionIndex < 0) {
      return Response.json({ ok: false, error: "بيانات غير صالحة" }, { status: 400 });
    }

    const compRows = await db
      .select()
      .from(competitions)
      .where(eq(competitions.code, cleanCode))
      .limit(1);
    const comp = compRows[0];
    if (!comp || comp.status !== "question") {
      return Response.json(
        { ok: false, error: "انتهى وقت الإجابة على هذا السؤال" },
        { status: 400 }
      );
    }

    const already = await db
      .select({ id: competitionAnswers.id })
      .from(competitionAnswers)
      .where(
        and(
          eq(competitionAnswers.competitionId, comp.id),
          eq(competitionAnswers.playerId, playerId),
          eq(competitionAnswers.questionIndex, comp.currentIndex)
        )
      )
      .limit(1);

    if (already[0]) {
      return Response.json({ ok: true, duplicate: true });
    }

    const questions = (comp.questionsJson as StoredCompQuestion[]) ?? [];
    const currentQ = questions[comp.currentIndex];
    if (!currentQ) {
      return Response.json({ ok: false, error: "سؤال غير متاح" }, { status: 400 });
    }

    const elapsedSec = comp.questionStartedAt
      ? Math.max(0, (Date.now() - comp.questionStartedAt.getTime()) / 1000)
      : 0;

    if (elapsedSec > comp.questionSeconds + 2) {
      return Response.json(
        { ok: false, error: "انتهى وقت السؤال" },
        { status: 400 }
      );
    }

    const correct = optionIndex === currentQ.answer;
    const speedRatio = Math.max(
      0,
      Math.min(1, 1 - elapsedSec / Math.max(1, comp.questionSeconds))
    );
    const points = correct ? Math.round(50 + 50 * speedRatio) : 0;

    await db.insert(competitionAnswers).values({
      competitionId: comp.id,
      playerId,
      questionIndex: comp.currentIndex,
      optionIndex,
      correct,
      points,
      answeredAt: new Date(),
    });

    if (points > 0) {
      await db
        .update(competitionPlayers)
        .set({ score: sql`${competitionPlayers.score} + ${points}` })
        .where(eq(competitionPlayers.id, playerId));
    }

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر تسجيل الإجابة",
      },
      { status: 500 }
    );
  }
}
