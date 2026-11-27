"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConfettiOverlay } from "@/components/HajjVisuals";
import { LESSON_TITLE_PLAIN } from "@/lib/lesson";
import { DEFAULT_SETTINGS, normalizeSettings } from "@/lib/settings";
import { useLessonSound } from "@/lib/sound";
import {
  UnauthorizedError,
  getTeacherToken,
  teacherFetch,
} from "@/lib/teacher-client";

type LiveCompData = {
  code: string;
  classroom: string;
  allowedClassrooms?: string[];
  singleClassroom?: boolean;
  status: "lobby" | "question" | "reveal" | "finished";
  currentIndex: number;
  totalQuestions: number;
  questionSeconds: number;
  questionStartedAt: string | null;
  question: {
    prompt: string;
    options: string[];
    answer: number | null;
    explain: string;
  } | null;
  answersCount: number;
  optionCounts?: number[];
  players: Array<{
    id: number;
    name: string;
    team: string;
    score: number;
    rank: number;
  }>;
  teams: Array<{
    name: string;
    players: number;
    score: number;
  }>;
};

const LETTERS = ["أ", "ب", "ج", "د"];
const MEDALS = ["🥇", "🥈", "🥉"];
const OPT_BORDERS = [
  "border-emerald-400 bg-emerald-50 text-emerald-900",
  "border-amber-400 bg-amber-50 text-amber-900",
  "border-sky-400 bg-sky-50 text-sky-900",
  "border-rose-400 bg-rose-50 text-rose-900",
];

export default function CompetitionBoardPage() {
  const params = useParams<{ code: string }>();
  const code = params.code ?? "";

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const sound = useLessonSound(settings.sound);
  const [comp, setComp] = useState<LiveCompData | null>(null);
  const [notFoundMsg, setNotFoundMsg] = useState("");
  const [isTeacher, setIsTeacher] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [joinUrl, setJoinUrl] = useState("/play");
  const [now, setNow] = useState(() => Date.now());
  const clockOffsetRef = useRef(0);
  const autoRevealIdxRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string | null>(null);

  useEffect(() => {
    setIsTeacher(Boolean(getTeacherToken()));
    if (typeof window !== "undefined") {
      setJoinUrl(`${window.location.origin}/play`);
    }
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.settings) setSettings(normalizeSettings(d.settings));
      })
      .catch(() => {});
  }, []);

  const pollState = useCallback(async () => {
    if (!code) return;
    try {
      const res = await fetch(`/api/competitions/${encodeURIComponent(code)}`, {
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        serverNow?: string;
        competition?: LiveCompData;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.competition) {
        if (res.status === 404) {
          setNotFoundMsg(data.error || "المسابقة غير موجودة");
        }
        return;
      }
      if (data.serverNow) {
        clockOffsetRef.current =
          new Date(data.serverNow).getTime() - Date.now();
      }
      setComp(data.competition);
    } catch {
      // ignore transient poll error
    }
  }, [code]);

  useEffect(() => {
    void pollState();
    const id = window.setInterval(() => void pollState(), 1500);
    return () => window.clearInterval(id);
  }, [pollState]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const remainingMs = useMemo(() => {
    if (!comp?.questionStartedAt || comp.status !== "question") return 0;
    const startMs = new Date(comp.questionStartedAt).getTime();
    const serverNow = now + clockOffsetRef.current;
    return Math.max(0, comp.questionSeconds * 1000 - (serverNow - startMs));
  }, [comp, now]);

  const sendControl = useCallback(
    async (action: "start" | "reveal" | "next" | "finish") => {
      if (!code) return;
      setActionBusy(true);
      try {
        const res = await teacherFetch(
          `/api/competitions/${encodeURIComponent(code)}/control`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action }),
          }
        );
        if (res.ok) await pollState();
      } catch (err) {
        if (err instanceof UnauthorizedError) setIsTeacher(false);
      } finally {
        setActionBusy(false);
      }
    },
    [code, pollState]
  );

  useEffect(() => {
    if (
      comp?.status === "question" &&
      remainingMs <= 0 &&
      isTeacher &&
      autoRevealIdxRef.current !== comp.currentIndex
    ) {
      autoRevealIdxRef.current = comp.currentIndex;
      void sendControl("reveal");
    }
  }, [comp, remainingMs, isTeacher, sendControl]);

  useEffect(() => {
    const st = comp?.status;
    if (st && st !== prevStatusRef.current) {
      if (prevStatusRef.current) {
        if (st === "reveal") sound.playCorrect();
        if (st === "finished") sound.playComplete();
        if (st === "question") sound.playClick();
      }
      prevStatusRef.current = st;
    }
  }, [comp?.status, sound]);

  if (notFoundMsg) {
    return (
      <main className="grid min-h-screen place-items-center px-4">
        <section className="card max-w-md p-8 text-center">
          <div className="text-5xl">🔎</div>
          <h1 className="mt-3 text-2xl font-black text-ramadan-deep">
            {notFoundMsg}
          </h1>
          <Link href="/teacher" className="btn-primary mt-5">
            ↩ لوحة المعلم
          </Link>
        </section>
      </main>
    );
  }

  if (!comp) {
    return (
      <main className="grid min-h-screen place-items-center">
        <p className="text-2xl font-black text-ramadan-deep">
          ⏳ جارٍ تحميل لوحة المسابقة...
        </p>
      </main>
    );
  }

  const allowedList =
    comp.allowedClassrooms && comp.allowedClassrooms.length > 0
      ? comp.allowedClassrooms
      : settings.school.classrooms;
  const isSingleClassroom =
    comp.singleClassroom ?? allowedList.length === 1;
  const singleClassroomName = allowedList[0] ?? comp.classroom;

  const secsLeft = Math.ceil(remainingMs / 1000);
  const progressRatio =
    comp.status === "question"
      ? remainingMs / (comp.questionSeconds * 1000)
      : 0;
  const isLastQ = comp.currentIndex >= comp.totalQuestions - 1;
  const top10 = comp.players.slice(0, 10);
  const topTeam = [...comp.teams].sort((a, b) => b.score - a.score)[0];
  const isTie =
    comp.teams.length > 1 &&
    comp.teams.every((t) => t.score === comp.teams[0].score);
  const totalClassPoints = comp.players.reduce((s, p) => s + p.score, 0);

  return (
    <div className="min-h-screen pattern-bg text-white">
      {comp.status === "finished" && <ConfettiOverlay />}

      <header className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-white/15 px-6 py-4">
        <div>
          <h1 className="text-2xl font-black sm:text-3xl">
            🏆 مسابقة «{LESSON_TITLE_PLAIN}» المباشرة
          </h1>
          <p className="mt-0.5 text-sm font-bold text-emerald-100">
            {settings.school.schoolName} •{" "}
            {isSingleClassroom
              ? `🎯 مخصصة لطلاب: ${singleClassroomName}`
              : `🏫 منافسة بين: ${allowedList.join(" × ")}`}
          </p>
        </div>

        <div className="flex items-center gap-4 rounded-2xl bg-white/10 px-5 py-2">
          <div className="text-center">
            <p className="text-xs font-bold text-emerald-100">ادخلوا إلى</p>
            <p className="text-base font-black sm:text-lg" dir="ltr">
              {joinUrl}
            </p>
          </div>
          <div className="h-10 w-px bg-white/30" />
          <div className="text-center">
            <p className="text-xs font-bold text-emerald-100">رمز المسابقة</p>
            <p
              className="text-4xl font-black tracking-widest text-ramadan-gold"
              dir="ltr"
            >
              {comp.code}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-black">
            👥 {comp.players.length} مشارك
          </span>
          <button
            type="button"
            onClick={sound.toggleMute}
            className="cursor-pointer rounded-full bg-white/15 px-3 py-1 text-sm font-black"
          >
            {sound.muted ? "🔇" : "🔊"}
          </button>
          <Link
            href="/teacher"
            className="rounded-full bg-white/15 px-3 py-1 text-sm font-black hover:bg-white/25"
          >
            ↩ اللوحة
          </Link>
        </div>
      </header>

      {!isTeacher && (
        <p className="no-print mx-6 mt-4 rounded-2xl border border-amber-300/60 bg-amber-100/20 px-4 py-2 text-center text-sm font-bold text-amber-100">
          👀 وضع العرض فقط — للتحكم في المسابقة سجّل الدخول من{" "}
          <Link href="/teacher" className="underline">
            لوحة المعلم
          </Link>
          .
        </p>
      )}

      <main className="mx-auto max-w-6xl px-6 py-6">
        {/* Top Score Summary: Single Classroom vs Multi-Classroom Bars */}
        {isSingleClassroom ? (
          <section className="mb-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-3xl bg-white/10 p-4">
              <p className="text-xs font-bold text-emerald-100">
                🏫 الشعبة المحددة للمسابقة
              </p>
              <p className="mt-1 text-2xl font-black text-ramadan-gold">
                {singleClassroomName}
              </p>
            </div>
            <div className="rounded-3xl bg-white/10 p-4">
              <p className="text-xs font-bold text-emerald-100">
                👥 طلاب الشعبة المشاركون
              </p>
              <p className="mt-1 text-2xl font-black">
                {comp.players.length} طالب • {totalClassPoints} نقطة
              </p>
            </div>
            <div className="rounded-3xl bg-white/10 p-4">
              <p className="text-xs font-bold text-emerald-100">
                🥇 المتصدر في {singleClassroomName}
              </p>
              <p className="mt-1 truncate text-2xl font-black text-ramadan-gold">
                {comp.players[0] && comp.players[0].score > 0
                  ? `${comp.players[0].name} (${comp.players[0].score})`
                  : "بانتظار الانطلاق"}
              </p>
            </div>
          </section>
        ) : (
          <section className="mb-6 grid gap-3 sm:grid-cols-2">
            {comp.teams.slice(0, 6).map((team, idx) => {
              const maxTeamScore = Math.max(
                1,
                ...comp.teams.map((t) => t.score)
              );
              return (
                <div key={team.name} className="rounded-3xl bg-white/10 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xl font-black">
                      {idx === 0 ? "🅰️" : idx === 1 ? "🅱️" : "🏫"} {team.name}
                    </p>
                    <p className="text-3xl font-black text-ramadan-gold">
                      {team.score}
                    </p>
                  </div>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/20">
                    <div
                      className="h-full rounded-full bg-ramadan-gold transition-all duration-700"
                      style={{
                        width: `${Math.max(
                          4,
                          Math.round((team.score / maxTeamScore) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-xs font-bold text-emerald-100">
                    {team.players} طالب
                  </p>
                </div>
              );
            })}
          </section>
        )}

        {comp.status === "lobby" && (
          <section className="card p-6 text-center text-slate-800">
            <div className="text-6xl">🕋</div>
            <h2 className="mt-2 text-3xl font-black text-ramadan-deep">
              {isSingleClassroom
                ? `بانتظار انضمام طلاب «${singleClassroomName}»`
                : "بانتظار انضمام الطلاب"}
            </h2>
            <p className="mt-1 font-bold text-slate-500">
              {isSingleClassroom ? (
                <>
                  المسابقة مخصصة لشعبة{" "}
                  <span className="rounded-lg bg-ramadan-mint px-2 py-0.5 font-black text-ramadan-deep">
                    {singleClassroomName}
                  </span>{" "}
                  • اكتبوا الرمز{" "}
                  <span className="font-black text-ramadan-deep">
                    {comp.code}
                  </span>{" "}
                  واسمكم فقط • {comp.totalQuestions} أسئلة ({comp.questionSeconds}{" "}
                  ثانية لكل سؤال)
                </>
              ) : (
                <>
                  الشعب المشاركة:{" "}
                  <span className="font-black text-ramadan-deep">
                    {allowedList.join(" و ")}
                  </span>{" "}
                  • الرمز{" "}
                  <span className="font-black text-ramadan-deep">
                    {comp.code}
                  </span>{" "}
                  • {comp.totalQuestions} أسئلة • {comp.questionSeconds} ثانية لكل
                  سؤال
                </>
              )}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {comp.players.length === 0 && (
                <span className="font-bold text-slate-400">
                  لم ينضم أحد بعد...
                </span>
              )}
              {comp.players.map((p) => (
                <span
                  key={p.id}
                  className="animate-pop rounded-full border-2 border-emerald-200 bg-white px-4 py-1.5 text-lg font-black text-ramadan-deep"
                >
                  🧒 {p.name}
                  {!isSingleClassroom && (
                    <span className="mr-1 text-xs text-slate-400">
                      ({p.team})
                    </span>
                  )}
                </span>
              ))}
            </div>

            {isTeacher && (
              <button
                type="button"
                className="btn-primary mt-6 px-10 py-4 text-2xl"
                disabled={actionBusy}
                onClick={() => void sendControl("start")}
              >
                ▶ ابدأ المسابقة الآن
              </button>
            )}
          </section>
        )}

        {(comp.status === "question" || comp.status === "reveal") &&
          comp.question && (
            <section className="card overflow-hidden text-slate-800">
              <div className="flex items-center justify-between border-b border-emerald-100 px-6 py-3">
                <span className="chip">
                  ❓ السؤال {comp.currentIndex + 1} من {comp.totalQuestions}
                </span>
                <span className="chip">
                  📨 الإجابات: {comp.answersCount} / {comp.players.length}
                </span>
                {comp.status === "question" ? (
                  <span
                    className={`text-4xl font-black ${
                      secsLeft <= 5
                        ? "animate-pulse text-rose-600"
                        : "text-ramadan-deep"
                    }`}
                  >
                    ⏱️ {secsLeft}
                  </span>
                ) : (
                  <span className="chip bg-emerald-100 text-emerald-800">
                    ✅ تم كشف الإجابة
                  </span>
                )}
              </div>

              {comp.status === "question" && (
                <div className="h-3 bg-slate-100">
                  <div
                    className="h-full bg-gradient-to-l from-ramadan-green to-ramadan-gold transition-all duration-200"
                    style={{ width: `${progressRatio * 100}%` }}
                  />
                </div>
              )}

              <div className="p-6">
                <h2 className="text-center text-3xl font-black leading-relaxed text-ramadan-deep sm:text-4xl">
                  {comp.question.prompt}
                </h2>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {comp.question.options.map((opt, idx) => {
                    const isRight = comp.question?.answer === idx;
                    const count = comp.optionCounts?.[idx] ?? 0;
                    const denom = Math.max(1, comp.answersCount);

                    return (
                      <div
                        key={idx}
                        className={`relative overflow-hidden rounded-2xl border-4 px-5 py-5 text-2xl font-black transition ${
                          OPT_BORDERS[idx % OPT_BORDERS.length]
                        } ${
                          comp.status === "reveal" && !isRight
                            ? "opacity-50"
                            : ""
                        } ${
                          comp.status === "reveal" && isRight
                            ? "scale-[1.02] ring-4 ring-emerald-300"
                            : ""
                        }`}
                      >
                        {comp.status === "reveal" && (
                          <div
                            className="absolute inset-y-0 right-0 bg-black/5"
                            style={{
                              width: `${Math.round((count / denom) * 100)}%`,
                            }}
                          />
                        )}
                        <div className="relative flex items-center gap-3">
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/80 text-xl">
                            {LETTERS[idx]}
                          </span>
                          <span className="flex-1">{opt}</span>
                          {comp.status === "reveal" && (
                            <span className="text-lg">
                              {isRight ? "✅ " : ""}
                              {count}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {comp.status === "reveal" && comp.question.explain && (
                  <p className="mt-5 rounded-2xl bg-ramadan-sand px-4 py-3 text-center text-xl font-bold text-ramadan-deep">
                    💡 {comp.question.explain}
                  </p>
                )}
              </div>

              {comp.status === "reveal" && top10.length > 0 && (
                <div className="border-t border-emerald-100 p-6">
                  <h3 className="mb-3 text-xl font-black text-ramadan-deep">
                    📊 الترتيب الحالي{" "}
                    {isSingleClassroom ? `في ${singleClassroomName}` : ""}
                  </h3>
                  <ol className="grid gap-2 sm:grid-cols-2">
                    {top10.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-emerald-100 bg-white px-3 py-2"
                      >
                        <span className="font-black text-slate-700">
                          {MEDALS[p.rank - 1] ?? `${p.rank}.`} {p.name}{" "}
                          {!isSingleClassroom && (
                            <span className="text-xs text-slate-400">
                              ({p.team})
                            </span>
                          )}
                        </span>
                        <span className="font-black text-ramadan-deep">
                          {p.score}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {isTeacher && (
                <div className="flex flex-wrap items-center justify-center gap-3 border-t border-emerald-100 bg-emerald-50/60 px-6 py-4">
                  {comp.status === "question" && (
                    <button
                      type="button"
                      className="btn-gold"
                      disabled={actionBusy}
                      onClick={() => void sendControl("reveal")}
                    >
                      👁️ إظهار الإجابة الآن
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={actionBusy}
                    onClick={() =>
                      void sendControl(isLastQ ? "finish" : "next")
                    }
                  >
                    {isLastQ
                      ? "🏁 إنهاء المسابقة وعرض الفائزين"
                      : "⏭ السؤال التالي"}
                  </button>
                  {!isLastQ && (
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={actionBusy}
                      onClick={() => void sendControl("finish")}
                    >
                      🏁 إنهاء مبكر
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

        {comp.status === "finished" && (
          <section className="card p-6 text-center text-slate-800">
            <div className="text-6xl">🎉🏆🎉</div>
            <h2 className="mt-2 text-3xl font-black text-ramadan-deep">
              {isSingleClassroom
                ? `انتهت مسابقة «${singleClassroomName}» — مبارك للأبطال!`
                : "انتهت المسابقة — مبارك للفائزين!"}
            </h2>
            {!isSingleClassroom && topTeam && !isTie && topTeam.score > 0 && (
              <p className="mt-2 text-xl font-black text-ramadan-gold-dark">
                🏅 الشعبة المتصدرة: {topTeam.name} بمجموع {topTeam.score} نقطة
              </p>
            )}
            {!isSingleClassroom && isTie && (
              <p className="mt-2 text-xl font-black text-ramadan-gold-dark">
                🤝 تعادل رائع بين الشعب المتنافسة!
              </p>
            )}

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {comp.players.slice(0, 3).map((p, idx) => (
                <div
                  key={p.id}
                  className={`rounded-3xl border-2 p-5 ${
                    idx === 0
                      ? "border-ramadan-gold bg-amber-50 sm:order-2 sm:-translate-y-2"
                      : idx === 1
                        ? "border-slate-300 bg-slate-50 sm:order-1"
                        : "border-orange-300 bg-orange-50 sm:order-3"
                  }`}
                >
                  <div className="text-5xl">{MEDALS[idx]}</div>
                  <p className="mt-2 text-2xl font-black text-ramadan-deep">
                    {p.name}
                  </p>
                  <p className="text-sm font-bold text-slate-500">{p.team}</p>
                  <p className="mt-1 text-2xl font-black text-ramadan-gold-dark">
                    {p.score} نقطة
                  </p>
                </div>
              ))}
            </div>

            {comp.players.length > 3 && (
              <div className="mx-auto mt-6 max-w-xl text-right">
                <p className="mb-2 text-sm font-black text-ramadan-deep">
                  📋 بقية الترتيب:
                </p>
                <ol className="space-y-1.5">
                  {comp.players.slice(3, 12).map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-emerald-100 bg-slate-50 px-3 py-2 text-sm font-bold"
                    >
                      <span>
                        {p.rank}. {p.name}
                        {!isSingleClassroom ? ` (${p.team})` : ""}
                      </span>
                      <span className="font-black text-ramadan-deep">
                        {p.score} نقطة
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div className="mt-6 flex justify-center gap-3">
              <Link href="/teacher" className="btn-primary">
                ↩ العودة إلى لوحة المعلم
              </Link>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
