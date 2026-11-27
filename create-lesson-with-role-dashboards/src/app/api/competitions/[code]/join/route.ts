import { eq } from "drizzle-orm";
import { db } from "@/db";
import { competitionPlayers, competitions } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { DEFAULT_CLASSROOMS } from "@/lib/lesson";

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
      name?: string;
      team?: string;
    };
    const name = (body.name ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    const team = (body.team ?? "").trim().slice(0, 40) || DEFAULT_CLASSROOMS[0];

    if (name.length < 2) {
      return Response.json(
        { ok: false, error: "اكتب اسمك (حرفان على الأقل)" },
        { status: 400 }
      );
    }

    const compRows = await db
      .select()
      .from(competitions)
      .where(eq(competitions.code, cleanCode))
      .limit(1);

    const comp = compRows[0];
    if (!comp) {
      return Response.json(
        { ok: false, error: "رمز المسابقة غير صحيح" },
        { status: 404 }
      );
    }
    if (comp.status === "finished") {
      return Response.json(
        { ok: false, error: "انتهت هذه المسابقة بالفعل" },
        { status: 400 }
      );
    }

    const inserted = await db
      .insert(competitionPlayers)
      .values({
        competitionId: comp.id,
        name,
        team,
        score: 0,
        joinedAt: new Date(),
      })
      .returning({ id: competitionPlayers.id });

    return Response.json({
      ok: true,
      playerId: inserted[0].id,
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر الانضمام",
      },
      { status: 500 }
    );
  }
}
