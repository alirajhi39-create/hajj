import { pool } from "@/db";

let initializedPromise: Promise<void> | null = null;

export function ensureDatabaseTables(): Promise<void> {
  if (!initializedPromise) {
    initializedPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS students (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          classroom TEXT NOT NULL DEFAULT 'شعبة أ',
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS attempts (
          id SERIAL PRIMARY KEY,
          student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
          score INTEGER NOT NULL DEFAULT 0,
          max_score INTEGER NOT NULL DEFAULT 140,
          duration_sec INTEGER,
          certificate_name TEXT,
          started_at TIMESTAMP NOT NULL DEFAULT NOW(),
          completed_at TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS station_results (
          id SERIAL PRIMARY KEY,
          attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
          station_index INTEGER NOT NULL,
          station_key TEXT NOT NULL,
          station_title TEXT NOT NULL,
          correct BOOLEAN NOT NULL DEFAULT FALSE,
          tries INTEGER NOT NULL DEFAULT 1,
          points INTEGER NOT NULL DEFAULT 0,
          max_points INTEGER NOT NULL DEFAULT 10,
          time_sec INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS custom_sounds (
          key TEXT PRIMARY KEY,
          filename TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          size INTEGER NOT NULL,
          data_base64 TEXT NOT NULL,
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS competitions (
          id SERIAL PRIMARY KEY,
          code TEXT NOT NULL UNIQUE,
          classroom TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'lobby',
          current_index INTEGER NOT NULL DEFAULT 0,
          question_seconds INTEGER NOT NULL DEFAULT 20,
          question_started_at TIMESTAMP,
          questions_json JSONB NOT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS competition_players (
          id SERIAL PRIMARY KEY,
          competition_id INTEGER NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          team TEXT NOT NULL,
          score INTEGER NOT NULL DEFAULT 0,
          joined_at TIMESTAMP NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS competition_answers (
          id SERIAL PRIMARY KEY,
          competition_id INTEGER NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
          player_id INTEGER NOT NULL REFERENCES competition_players(id) ON DELETE CASCADE,
          question_index INTEGER NOT NULL,
          option_index INTEGER NOT NULL,
          correct BOOLEAN NOT NULL,
          points INTEGER NOT NULL DEFAULT 0,
          answered_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);
    })().catch((err) => {
      initializedPromise = null;
      throw err;
    });
  }
  return initializedPromise;
}
