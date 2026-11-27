import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { appSettings, attempts, stationResults, students } from "@/db/schema";
import { ensureDatabaseTables } from "./db-init";
import {
  MAX_TOTAL_SCORE,
  STATIONS,
  calcPercent,
} from "./lesson";
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  type GlobalSettings,
} from "./settings";

export type StationResultView = {
  stationIndex: number;
  stationKey: string;
  stationTitle: string;
  icon: string;
  correct: boolean;
  tries: number;
  points: number;
  maxPoints: number;
  timeSec: number;
};

export type AttemptView = {
  id: number;
  studentId: number;
  score: number;
  maxScore: number;
  percent: number;
  durationSec: number | null;
  certificateName: string | null;
  startedAt: string;
  completedAt: string | null;
  stationsDone: number;
  results: StationResultView[];
};

export type StudentOverviewRow = {
  id: number;
  name: string;
  classroom: string;
  attempts: AttemptView[];
  completedCount: number;
  best: AttemptView | null;
  latest: AttemptView | null;
  lastActivity: string | null;
};

export type StationStatRow = {
  index: number;
  key: string;
  icon: string;
  title: string;
  maxPoints: number;
  answered: number;
  firstTryCorrect: number;
  avgPercent: number;
  avgTries: number;
};

export type TeacherOverviewData = {
  classroom: string;
  classrooms: string[];
  settings: GlobalSettings;
  totals: {
    students: number;
    attempts: number;
    completed: number;
    inProgress: number;
    avgPercent: number;
    certificates: number;
  };
  stationStats: StationStatRow[];
  students: StudentOverviewRow[];
};

export async function getGlobalSettingsFromDb(): Promise<GlobalSettings> {
  await ensureDatabaseTables();
  const rows = await db
    .select()
    .from(appSettings)
    .where(eq(appSettings.key, "global"))
    .limit(1);
  if (!rows[0]) return DEFAULT_SETTINGS;
  return normalizeSettings(rows[0].value);
}

export async function getTeacherOverviewData(
  classroomFilter = ""
): Promise<TeacherOverviewData> {
  await ensureDatabaseTables();
  const settings = await getGlobalSettingsFromDb();

  const allStudents = await db
    .select()
    .from(students)
    .orderBy(desc(students.updatedAt), desc(students.id));

  const allAttempts = await db
    .select()
    .from(attempts)
    .orderBy(desc(attempts.startedAt), desc(attempts.id));

  const allResults = await db.select().from(stationResults);

  const classroomSet = new Set<string>(settings.school.classrooms);
  for (const st of allStudents) {
    if (st.classroom.trim()) classroomSet.add(st.classroom.trim());
  }
  const classrooms = Array.from(classroomSet);

  const trimmedFilter = classroomFilter.trim();
  const filteredStudents = trimmedFilter
    ? allStudents.filter((s) => s.classroom === trimmedFilter)
    : allStudents;

  const allowedStudentIds = new Set(filteredStudents.map((s) => s.id));

  const resultsByAttempt = new Map<number, StationResultView[]>();
  for (const r of allResults) {
    const stMeta = STATIONS[r.stationIndex];
    const item: StationResultView = {
      stationIndex: r.stationIndex,
      stationKey: r.stationKey,
      stationTitle: stMeta?.title ?? r.stationTitle,
      icon: stMeta?.icon ?? "📍",
      correct: r.correct,
      tries: r.tries,
      points: r.points,
      maxPoints: r.maxPoints || stMeta?.maxPoints || 10,
      timeSec: r.timeSec,
    };
    const arr = resultsByAttempt.get(r.attemptId) ?? [];
    arr.push(item);
    resultsByAttempt.set(r.attemptId, arr);
  }

  const attemptsByStudent = new Map<number, AttemptView[]>();
  const filteredAttempts: AttemptView[] = [];

  for (const att of allAttempts) {
    if (!allowedStudentIds.has(att.studentId)) continue;
    const resList = (resultsByAttempt.get(att.id) ?? []).sort(
      (a, b) => a.stationIndex - b.stationIndex
    );
    const computedScore = resList.reduce((sum, x) => sum + x.points, 0);
    const finalScore = Math.max(att.score, computedScore);
    const maxScore = att.maxScore || MAX_TOTAL_SCORE;
    const view: AttemptView = {
      id: att.id,
      studentId: att.studentId,
      score: finalScore,
      maxScore,
      percent: calcPercent(finalScore, maxScore),
      durationSec: att.durationSec,
      certificateName: att.certificateName,
      startedAt: att.startedAt.toISOString(),
      completedAt: att.completedAt ? att.completedAt.toISOString() : null,
      stationsDone: resList.length,
      results: resList,
    };
    filteredAttempts.push(view);
    const list = attemptsByStudent.get(att.studentId) ?? [];
    list.push(view);
    attemptsByStudent.set(att.studentId, list);
  }

  const studentRows: StudentOverviewRow[] = filteredStudents.map((s) => {
    const sAttempts = attemptsByStudent.get(s.id) ?? [];
    const completedAttempts = sAttempts.filter((a) => !!a.completedAt);
    const poolForBest = completedAttempts.length > 0 ? completedAttempts : sAttempts;
    const best =
      poolForBest.length > 0
        ? [...poolForBest].sort((a, b) => b.score - a.score)[0]
        : null;
    const latest = sAttempts[0] ?? null;
    const lastActivity =
      latest?.completedAt ?? latest?.startedAt ?? s.updatedAt.toISOString();

    return {
      id: s.id,
      name: s.name,
      classroom: s.classroom,
      attempts: sAttempts,
      completedCount: completedAttempts.length,
      best,
      latest,
      lastActivity,
    };
  });

  // Sort students: highest best score first, then most recent activity
  studentRows.sort((a, b) => {
    const scoreA = a.best?.score ?? -1;
    const scoreB = b.best?.score ?? -1;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return (b.lastActivity ?? "").localeCompare(a.lastActivity ?? "");
  });

  const completedList = filteredAttempts.filter((a) => !!a.completedAt);
  const inProgressCount = filteredAttempts.length - completedList.length;
  const avgPercent =
    completedList.length > 0
      ? Math.round(
          completedList.reduce((acc, a) => acc + a.percent, 0) /
            completedList.length
        )
      : filteredAttempts.length > 0
        ? Math.round(
            filteredAttempts.reduce((acc, a) => acc + a.percent, 0) /
              filteredAttempts.length
          )
        : 0;

  const certificatesCount = completedList.length;

  // Station analytics across filtered attempts
  const stationStats: StationStatRow[] = STATIONS.map((st, idx) => {
    const matching: StationResultView[] = [];
    for (const att of filteredAttempts) {
      const found = att.results.find((r) => r.stationIndex === idx);
      if (found) matching.push(found);
    }
    const answered = matching.length;
    const firstTryCorrect = matching.filter((m) => m.tries === 1 && m.correct).length;
    const avgStationPercent =
      answered > 0
        ? Math.round(
            matching.reduce(
              (acc, m) => acc + calcPercent(m.points, m.maxPoints || st.maxPoints),
              0
            ) / answered
          )
        : 0;
    const avgTries =
      answered > 0
        ? Number(
            (matching.reduce((acc, m) => acc + m.tries, 0) / answered).toFixed(1)
          )
        : 0;

    return {
      index: idx,
      key: st.key,
      icon: st.icon,
      title: st.title,
      maxPoints: st.maxPoints,
      answered,
      firstTryCorrect,
      avgPercent: avgStationPercent,
      avgTries,
    };
  });

  return {
    classroom: trimmedFilter,
    classrooms,
    settings,
    totals: {
      students: studentRows.length,
      attempts: filteredAttempts.length,
      completed: completedList.length,
      inProgress: inProgressCount,
      avgPercent,
      certificates: certificatesCount,
    },
    stationStats,
    students: studentRows,
  };
}

export async function getAttemptReportById(attemptId: number): Promise<{
  student: { id: number; name: string; classroom: string };
  attempt: AttemptView;
  settings: GlobalSettings;
} | null> {
  await ensureDatabaseTables();
  const settings = await getGlobalSettingsFromDb();

  const attRows = await db
    .select()
    .from(attempts)
    .where(eq(attempts.id, attemptId))
    .limit(1);

  const att = attRows[0];
  if (!att) return null;

  const stuRows = await db
    .select()
    .from(students)
    .where(eq(students.id, att.studentId))
    .limit(1);

  const stu = stuRows[0];
  if (!stu) return null;

  const resRows = await db
    .select()
    .from(stationResults)
    .where(eq(stationResults.attemptId, att.id));

  const resList: StationResultView[] = resRows
    .map((r) => {
      const stMeta = STATIONS[r.stationIndex];
      return {
        stationIndex: r.stationIndex,
        stationKey: r.stationKey,
        stationTitle: stMeta?.title ?? r.stationTitle,
        icon: stMeta?.icon ?? "📍",
        correct: r.correct,
        tries: r.tries,
        points: r.points,
        maxPoints: r.maxPoints || stMeta?.maxPoints || 10,
        timeSec: r.timeSec,
      };
    })
    .sort((a, b) => a.stationIndex - b.stationIndex);

  const computedScore = resList.reduce((sum, x) => sum + x.points, 0);
  const finalScore = Math.max(att.score, computedScore);
  const maxScore = att.maxScore || MAX_TOTAL_SCORE;

  return {
    student: {
      id: stu.id,
      name: stu.name,
      classroom: stu.classroom,
    },
    attempt: {
      id: att.id,
      studentId: att.studentId,
      score: finalScore,
      maxScore,
      percent: calcPercent(finalScore, maxScore),
      durationSec: att.durationSec,
      certificateName: att.certificateName,
      startedAt: att.startedAt.toISOString(),
      completedAt: att.completedAt ? att.completedAt.toISOString() : null,
      stationsDone: resList.length,
      results: resList,
    },
    settings,
  };
}
