import { eq } from "drizzle-orm";
import { db } from "@/db";
import { customSounds } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";
import { MAX_SOUND_BYTES, VALID_SOUND_KEYS } from "@/lib/settings";
import { isTeacherAuthorized } from "@/lib/teacher-auth";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ key: string }> }
) {
  const { key } = await context.params;
  if (!VALID_SOUND_KEYS.has(key)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    await ensureDatabaseTables();
    const rows = await db
      .select()
      .from(customSounds)
      .where(eq(customSounds.key, key))
      .limit(1);
    const sound = rows[0];
    if (!sound) {
      return new Response("Not found", { status: 404 });
    }
    const buf = Buffer.from(sound.dataBase64, "base64");
    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type": sound.mimeType || "audio/mpeg",
        "Content-Length": String(buf.length),
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return new Response("Server error", { status: 500 });
  }
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ key: string }> }
) {
  if (!(await isTeacherAuthorized(req))) {
    return Response.json({ ok: false, error: "غير مصرح" }, { status: 401 });
  }

  const { key } = await context.params;
  if (!VALID_SOUND_KEYS.has(key)) {
    return Response.json({ ok: false, error: "مفتاح صوت غير صالح" }, { status: 400 });
  }

  try {
    await ensureDatabaseTables();
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof Blob)) {
      return Response.json({ ok: false, error: "لم يتم إرفاق ملف صوتي" }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_SOUND_BYTES) {
      return Response.json(
        { ok: false, error: "حجم الملف يتجاوز الحد المسموح (2.5 م.ب)" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    const filename =
      (formData.get("filename") as string | null)?.trim() ||
      ("name" in file && typeof file.name === "string" ? file.name : `${key}.webm`);
    const mimeType = file.type || "audio/webm";
    const now = new Date();

    await db
      .insert(customSounds)
      .values({
        key,
        filename,
        mimeType,
        size: file.size,
        dataBase64: base64,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: customSounds.key,
        set: {
          filename,
          mimeType,
          size: file.size,
          dataBase64: base64,
          updatedAt: now,
        },
      });

    return Response.json({
      ok: true,
      sound: {
        key,
        filename,
        mimeType,
        size: file.size,
        updatedAt: now.toISOString(),
      },
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر حفظ الصوت",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ key: string }> }
) {
  if (!(await isTeacherAuthorized(req))) {
    return Response.json({ ok: false, error: "غير مصرح" }, { status: 401 });
  }

  const { key } = await context.params;
  try {
    await ensureDatabaseTables();
    await db.delete(customSounds).where(eq(customSounds.key, key));
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false, error: "تعذر حذف الصوت" }, { status: 500 });
  }
}
