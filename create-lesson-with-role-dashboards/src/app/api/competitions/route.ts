import { eq } from "drizzle-orm";
import { db } from "@/db";
import { competitions } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { COMPETITION_QUESTIONS, shuffle } from "@/lib/lesson";
import { getGlobalSettingsFromDb } from "@/lib/overview-data";
import { serializeCompetitionClassrooms } from "@/lib/settings";
import { isTeacherAuthorized } from "@/lib/teacher-auth";

export const dynamic = "force-dynamic";

type StoredCompQuestion = {
  prompt: string;
  options: string[];
  answer: number;
  explain: string;
};

export async function POST(req: Request) {
  if (!(await isTeacherAuthorized(req))) {
    return Response.json({ ok: false, error: "غير مصرح" }, { status: 401 });
  }

  try {
    await ensureDatabaseTables();
    const body = (await req.json().catch(() => ({}))) as {
      classrooms?: string[];
      classroom?: string;
      count?: number;
      seconds?: number;
    };
    const settings = await getGlobalSettingsFromDb();

    let chosenClassrooms: string[] = [];
    if (Array.isArray(body.classrooms)) {
      chosenClassrooms = body.classrooms
        .map((c) => (typeof c === "string" ? c.trim().slice(0, 40) : ""))
        .filter((c) => c.length > 0);
    } else if (typeof body.classroom === "string" && body.classroom.trim()) {
      chosenClassrooms = [body.classroom.trim().slice(0, 40)];
    } else {
      chosenClassrooms = [...settings.school.classrooms];
    }

    if (chosenClassrooms.length === 0) {
      return Response.json(
        { ok: false, error: "يرجى اختيار شعبة واحدة على الأقل للمسابقة" },
        { status: 400 }
      );
    }

    const serializedClassroom = serializeCompetitionClassrooms(chosenClassrooms);

    const count = Math.min(
      COMPETITION_QUESTIONS.length,
      Math.max(6, Math.round(Number(body.count ?? 10)))
    );

    const questionSeconds =
      typeof body.seconds === "number" && Number.isFinite(body.seconds)
        ? Math.min(90, Math.max(10, Math.round(body.seconds)))
        : settings.competition.seconds;

    const picked = shuffle(COMPETITION_QUESTIONS).slice(0, count);
    const prepared: StoredCompQuestion[] = picked.map((q) => {
      const indices = shuffle(q.options.map((_, idx) => idx));
      return {
        prompt: q.prompt,
        options: indices.map((idx) => q.options[idx]),
        answer: indices.indexOf(q.answer),
        explain: q.explain,
      };
    });

    let code = "";
    for (let attempt = 0; attempt < 15; attempt++) {
      const candidate = String(Math.floor(1000 + Math.random() * 9000));
      const exists = await db
        .select({ id: competitions.id })
        .from(competitions)
        .where(eq(competitions.code, candidate))
        .limit(1);
      if (!exists[0]) {
        code = candidate;
        break;
      }
    }
    if (!code) {
      code = String(Math.floor(1000 + Math.random() * 9000));
    }

    await db.insert(competitions).values({
      code,
      classroom: serializedClassroom,
      status: "lobby",
      currentIndex: 0,
      questionSeconds,
      questionsJson: prepared,
      createdAt: new Date(),
    });

    return Response.json({
      ok: true,
      code,
      allowedClassrooms: chosenClassrooms,
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر إنشاء المسابقة",
      },
      { status: 500 }
    );
  }
}
