import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

export const students = pgTable("students", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  classroom: text("classroom").notNull().default("شعبة أ"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const attempts = pgTable("attempts", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  score: integer("score").notNull().default(0),
  maxScore: integer("max_score").notNull().default(140),
  durationSec: integer("duration_sec"),
  certificateName: text("certificate_name"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

export const stationResults = pgTable("station_results", {
  id: serial("id").primaryKey(),
  attemptId: integer("attempt_id")
    .notNull()
    .references(() => attempts.id, { onDelete: "cascade" }),
  stationIndex: integer("station_index").notNull(),
  stationKey: text("station_key").notNull(),
  stationTitle: text("station_title").notNull(),
  correct: boolean("correct").notNull().default(false),
  tries: integer("tries").notNull().default(1),
  points: integer("points").notNull().default(0),
  maxPoints: integer("max_points").notNull().default(10),
  timeSec: integer("time_sec").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const customSounds = pgTable("custom_sounds", {
  key: text("key").primaryKey(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  dataBase64: text("data_base64").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const competitions = pgTable("competitions", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  classroom: text("classroom").notNull().default(""),
  status: text("status").notNull().default("lobby"),
  currentIndex: integer("current_index").notNull().default(0),
  questionSeconds: integer("question_seconds").notNull().default(20),
  questionStartedAt: timestamp("question_started_at"),
  questionsJson: jsonb("questions_json").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const competitionPlayers = pgTable("competition_players", {
  id: serial("id").primaryKey(),
  competitionId: integer("competition_id")
    .notNull()
    .references(() => competitions.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  team: text("team").notNull(),
  score: integer("score").notNull().default(0),
  joinedAt: timestamp("joined_at").defaultNow().notNull(),
});

export const competitionAnswers = pgTable("competition_answers", {
  id: serial("id").primaryKey(),
  competitionId: integer("competition_id")
    .notNull()
    .references(() => competitions.id, { onDelete: "cascade" }),
  playerId: integer("player_id")
    .notNull()
    .references(() => competitionPlayers.id, { onDelete: "cascade" }),
  questionIndex: integer("question_index").notNull(),
  optionIndex: integer("option_index").notNull(),
  correct: boolean("correct").notNull(),
  points: integer("points").notNull().default(0),
  answeredAt: timestamp("answered_at").defaultNow().notNull(),
});
