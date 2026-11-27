import { db } from "@/db";
import { sql } from "drizzle-orm";
import { ensureDatabaseTables } from "@/lib/db-init";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.execute(sql`select 1`);
    await ensureDatabaseTables();
    const url = process.env.DATABASE_URL ?? "";
    const isLocal = url.includes("127.0.0.1") || url.includes("localhost");
    return Response.json({
      ok: true,
      database: {
        connected: true,
        provider: isLocal ? "local" : "postgres",
        host: isLocal ? "PostgreSQL" : "متصلة",
      },
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        database: {
          connected: false,
          provider: "none",
          error: error instanceof Error ? error.message : "Database error",
        },
      },
      { status: 500 }
    );
  }
}
