import { eq } from "drizzle-orm";
import { db } from "@/db";
import { competitionPlayers, competitions } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { getGlobalSettingsFromDb } from "@/lib/overview-data";
import { parseCompetitionClassrooms } from "@/lib/settings";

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
    const requestedTeam = (body.team ?? "").trim().slice(0, 40);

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

    const settings = await getGlobalSettingsFromDb();
    const allowedClassrooms = parseCompetitionClassrooms(
      comp.classroom,
      settings.school.classrooms
    );

    let assignedTeam = requestedTeam;
    if (allowedClassrooms.length === 1) {
      assignedTeam = allowedClassrooms[0];
    } else if (!allowedClassrooms.includes(requestedTeam)) {
      return Response.json(
        {
          ok: false,
          error: `يرجى اختيار إحدى الشُّعب المشاركة في المسابقة: ${allowedClassrooms.join(" أو ")}`,
        },
        { status: 400 }
      );
    }

    const inserted = await db
      .insert(competitionPlayers)
      .values({
        competitionId: comp.id,
        name,
        team: assignedTeam,
        score: 0,
        joinedAt: new Date(),
      })
      .returning({ id: competitionPlayers.id });

    return Response.json({
      ok: true,
      playerId: inserted[0].id,
      team: assignedTeam,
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
