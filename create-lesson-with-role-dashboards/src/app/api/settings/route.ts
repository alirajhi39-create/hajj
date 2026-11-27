import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appSettings } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { getGlobalSettingsFromDb } from "@/lib/overview-data";
import { normalizeSettings } from "@/lib/settings";
import { isTeacherAuthorized } from "@/lib/teacher-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getGlobalSettingsFromDb();
    return Response.json({ ok: true, settings });
  } catch {
    return Response.json({ ok: true, settings: normalizeSettings({}) });
  }
}

export async function PUT(req: Request) {
  if (!(await isTeacherAuthorized(req))) {
    return Response.json({ ok: false, error: "غير مصرح" }, { status: 401 });
  }

  try {
    await ensureDatabaseTables();
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const current = await getGlobalSettingsFromDb();
    const nextSettings = normalizeSettings(body, current);

    await db
      .insert(appSettings)
      .values({
        key: "global",
        value: nextSettings,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: {
          value: nextSettings,
          updatedAt: new Date(),
        },
      });

    if (typeof body.newTeacherPassword === "string" && body.newTeacherPassword.trim().length >= 3) {
      await db
        .insert(appSettings)
        .values({
          key: "teacher_password",
          value: { password: body.newTeacherPassword.trim() },
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: appSettings.key,
          set: {
            value: { password: body.newTeacherPassword.trim() },
            updatedAt: new Date(),
          },
        });
    }

    return Response.json({ ok: true, settings: nextSettings });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر حفظ الإعدادات",
      },
      { status: 500 }
    );
  }
}
