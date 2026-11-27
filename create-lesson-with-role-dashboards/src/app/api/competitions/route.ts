import { eq } from "drizzle-orm";
import { db } from "@/db";
import { competitions } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { COMPETITION_QUESTIONS, shuffle } from "@/lib/lesson";
import { getGlobalSettingsFromDb } from "@/lib/overview-data";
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
      classroom?: string;
      count?: number;
    };
    const settings = await getGlobalSettingsFromDb();
    const classroom = (body.classroom ?? "").trim().slice(0, 40);
    const count = Math.min(
      COMPETITION_QUESTIONS.length,
      Math.max(6, Number(body.count ?? 10))
    );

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
      classroom,
      status: "lobby",
      currentIndex: 0,
      questionSeconds: settings.competition.seconds,
      questionsJson: prepared,
      createdAt: new Date(),
    });

    return Response.json({ ok: true, code });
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
