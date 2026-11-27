import { sql } from "drizzle-orm";
import { db } from "@/db";
import { StudentApp } from "@/components/StudentApp";
import { ensureDatabaseTables } from "@/lib/db-init";
import { getGlobalSettingsFromDb } from "@/lib/overview-data";
import { DEFAULT_SETTINGS } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let dbReady = false;
  let settings = DEFAULT_SETTINGS;

  try {
    await db.execute(sql`select 1`);
    await ensureDatabaseTables();
    settings = await getGlobalSettingsFromDb();
    dbReady = true;
  } catch {
    dbReady = false;
  }

  return <StudentApp dbReady={dbReady} initialSettings={settings} />;
}
