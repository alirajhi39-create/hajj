import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  competitionAnswers,
  competitionPlayers,
  competitions,
} from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { getGlobalSettingsFromDb } from "@/lib/overview-data";
import { parseCompetitionClassrooms } from "@/lib/settings";
import type { CompetitionQuestion as StoredCompQuestion } from "@/lib/lesson";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const cleanCode = code.trim();

  try {
    await ensureDatabaseTables();
    const url = new URL(req.url);
    const playerIdParam = Number(url.searchParams.get("playerId") ?? 0);

    const compRows = await db
      .select()
      .from(competitions)
      .where(eq(competitions.code, cleanCode))
      .limit(1);
    const comp = compRows[0];
    if (!comp) {
      return Response.json(
        { ok: false, error: "لم يتم العثور على هذه المسابقة" },
        { status: 404 }
      );
    }

    const settings = await getGlobalSettingsFromDb();
    const allowedClassrooms = parseCompetitionClassrooms(
      comp.classroom,
      settings.school.classrooms
    );
    const singleClassroom = allowedClassrooms.length === 1;

    const questions = (comp.questionsJson as StoredCompQuestion[]) ?? [];
    const currentQ = questions[comp.currentIndex] ?? null;

    const playersRaw = await db
      .select()
      .from(competitionPlayers)
      .where(eq(competitionPlayers.competitionId, comp.id));

    const sortedPlayers = [...playersRaw].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.id - b.id;
    });

    const players = sortedPlayers.map((p, idx) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      score: p.score,
      rank: idx + 1,
    }));

    const teamNames = Array.from(
      new Set([
        ...allowedClassrooms,
        ...playersRaw.map((p) => p.team),
      ])
    );

    const teams = teamNames.map((tName) => {
      const members = playersRaw.filter((p) => p.team === tName);
      return {
        name: tName,
        players: members.length,
        score: members.reduce((sum, m) => sum + m.score, 0),
      };
    });

    const currentAnswers = await db
      .select()
      .from(competitionAnswers)
      .where(
        and(
          eq(competitionAnswers.competitionId, comp.id),
          eq(competitionAnswers.questionIndex, comp.currentIndex)
        )
      );

    const optionCounts = currentQ
      ? currentQ.options.map(
          (_, idx) => currentAnswers.filter((a) => a.optionIndex === idx).length
        )
      : [];

    let me: {
      id: number;
      name: string;
      team: string;
      score: number;
      rank: number;
      answer: { optionIndex: number; correct: boolean; points: number } | null;
    } | null = null;

    if (playerIdParam > 0) {
      const foundPlayer = players.find((p) => p.id === playerIdParam);
      if (foundPlayer) {
        const myAns = currentAnswers.find((a) => a.playerId === playerIdParam);
        me = {
          ...foundPlayer,
          answer: myAns
            ? {
                optionIndex: myAns.optionIndex,
                correct:
                  comp.status === "reveal" || comp.status === "finished"
                    ? myAns.correct
                    : false,
                points:
                  comp.status === "reveal" || comp.status === "finished"
                    ? myAns.points
                    : 0,
              }
            : null,
        };
      }
    }

    const revealAnswer = comp.status === "reveal" || comp.status === "finished";

    return Response.json({
      ok: true,
      serverNow: new Date().toISOString(),
      competition: {
        code: comp.code,
        classroom: allowedClassrooms.join("، "),
        allowedClassrooms,
        singleClassroom,
        status: comp.status as "lobby" | "question" | "reveal" | "finished",
        currentIndex: comp.currentIndex,
        totalQuestions: questions.length,
        questionSeconds: comp.questionSeconds,
        questionStartedAt: comp.questionStartedAt
          ? comp.questionStartedAt.toISOString()
          : null,
        question: currentQ
          ? {
              prompt: currentQ.prompt,
              options: currentQ.options,
              answer: revealAnswer ? currentQ.answer : null,
              explain: revealAnswer ? currentQ.explain : "",
            }
          : null,
        answersCount: currentAnswers.length,
        optionCounts: revealAnswer ? optionCounts : undefined,
        players,
        teams,
        me,
      },
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر جلب حالة المسابقة",
      },
      { status: 500 }
    );
  }
}
