import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, stationResults, students } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";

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
      certificateName?: string;
      durationSec?: number;
    };

    const allForAttempt = await db
      .select({ points: stationResults.points })
      .from(stationResults)
      .where(eq(stationResults.attemptId, attemptId));
    const totalScore = allForAttempt.reduce((acc, r) => acc + r.points, 0);

    const certName =
      typeof body.certificateName === "string" && body.certificateName.trim()
        ? body.certificateName.trim().slice(0, 60)
        : undefined;

    const durationSec =
      typeof body.durationSec === "number" && Number.isFinite(body.durationSec)
        ? Math.max(1, Math.round(body.durationSec))
        : undefined;

    const existingAttempt = await db
      .select()
      .from(attempts)
      .where(eq(attempts.id, attemptId))
      .limit(1);

    if (!existingAttempt[0]) {
      return Response.json({ ok: false, error: "المحاولة غير موجودة" }, { status: 404 });
    }

    await db
      .update(attempts)
      .set({
        score: Math.max(existingAttempt[0].score, totalScore),
        completedAt: existingAttempt[0].completedAt ?? new Date(),
        ...(certName ? { certificateName: certName } : {}),
        ...(durationSec !== undefined ? { durationSec } : {}),
      })
      .where(eq(attempts.id, attemptId));

    await db
      .update(students)
      .set({ updatedAt: new Date() })
      .where(eq(students.id, existingAttempt[0].studentId));

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر إكمال المحاولة",
      },
      { status: 500 }
    );
  }
}
