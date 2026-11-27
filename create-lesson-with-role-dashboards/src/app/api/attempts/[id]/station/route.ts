import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, stationResults, students } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { STATIONS } from "@/lib/lesson";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const attemptId = Number(id);
  if (!Number.isInteger(attemptId) || attemptId <= 0) {
    return Response.json({ ok: false, error: "معرف غير صالح" }, { status: 400 });
  }

  try {
    await ensureDatabaseTables();
    const body = (await req.json().catch(() => ({}))) as {
      stationIndex?: number;
      stationKey?: string;
      stationTitle?: string;
      correct?: boolean;
      tries?: number;
      points?: number;
      maxPoints?: number;
      timeSec?: number;
    };

    const stationIndex = Number(body.stationIndex ?? 0);
    if (
      !Number.isInteger(stationIndex) ||
      stationIndex < 0 ||
      stationIndex >= STATIONS.length
    ) {
      return Response.json({ ok: false, error: "محطة غير صالحة" }, { status: 400 });
    }

    const stMeta = STATIONS[stationIndex];
    const stationKey = body.stationKey || stMeta.key;
    const stationTitle = body.stationTitle || stMeta.title;
    const tries = Math.max(1, Math.round(Number(body.tries ?? 1)));
    const maxPoints = stMeta.maxPoints;
    const points = Math.max(0, Math.min(maxPoints, Math.round(Number(body.points ?? 0))));
    const correct = Boolean(body.correct ?? tries === 1);
    const timeSec = Math.max(0, Math.round(Number(body.timeSec ?? 1)));

    const existing = await db
      .select()
      .from(stationResults)
      .where(
        and(
          eq(stationResults.attemptId, attemptId),
          eq(stationResults.stationIndex, stationIndex)
        )
      )
      .limit(1);

    if (existing[0]) {
      await db
        .update(stationResults)
        .set({
          stationKey,
          stationTitle,
          correct,
          tries,
          points,
          maxPoints,
          timeSec,
        })
        .where(eq(stationResults.id, existing[0].id));
    } else {
      await db.insert(stationResults).values({
        attemptId,
        stationIndex,
        stationKey,
        stationTitle,
        correct,
        tries,
        points,
        maxPoints,
        timeSec,
      });
    }

    const allForAttempt = await db
      .select({ points: stationResults.points })
      .from(stationResults)
      .where(eq(stationResults.attemptId, attemptId));

    const totalScore = allForAttempt.reduce((acc, r) => acc + r.points, 0);

    const updatedAttempt = await db
      .update(attempts)
      .set({ score: totalScore })
      .where(eq(attempts.id, attemptId))
      .returning({ studentId: attempts.studentId });

    if (updatedAttempt[0]) {
      await db
        .update(students)
        .set({ updatedAt: new Date() })
        .where(eq(students.id, updatedAttempt[0].studentId));
    }

    return Response.json({ ok: true, score: totalScore });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر حفظ المحطة",
      },
      { status: 500 }
    );
  }
}
