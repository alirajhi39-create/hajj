import { db } from "@/db";
import { customSounds } from "@/db/schema";
import { ensureDatabaseTables } from "@/lib/db-init";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDatabaseTables();
    const rows = await db
      .select({
        key: customSounds.key,
        filename: customSounds.filename,
        mimeType: customSounds.mimeType,
        size: customSounds.size,
        updatedAt: customSounds.updatedAt,
      })
      .from(customSounds);

    return Response.json({
      ok: true,
      sounds: rows.map((r) => ({
        key: r.key,
        filename: r.filename,
        mimeType: r.mimeType,
        size: r.size,
        updatedAt: r.updatedAt.toISOString(),
      })),
    });
  } catch {
    return Response.json({ ok: true, sounds: [] });
  }
}
