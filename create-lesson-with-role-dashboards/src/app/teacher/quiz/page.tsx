"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ConfettiOverlay } from "@/components/HajjVisuals";
import {
  COMPETITION_QUESTIONS,
  DEFAULT_SCHOOL_NAME,
  LESSON_TITLE_PLAIN,
  shuffle,
} from "@/lib/lesson";
import { DEFAULT_SETTINGS, normalizeSettings } from "@/lib/settings";
import { useLessonSound } from "@/lib/sound";

type PreparedQuizQuestion = {
  prompt: string;
  options: string[];
  answer: number;
  explain: string;
};

type TeamState = {
  name: string;
  icon: string;
  score: number;
};

type GameState = {
  phase: "question" | "result" | "finished";
  teams: [TeamState, TeamState];
  questions: PreparedQuizQuestion[];
  index: number;
  starter: 0 | 1;
  turn: 0 | 1;
  stealing: boolean;
  firstChoice: number | null;
  finalChoice: number | null;
  message: string;
  timerOn: boolean;
  seconds: number;
  deadline: number | null;
  pausedRemaining: number | null;
};

const STORAGE_KEY = "hajj_team_quiz_v1";
const TEAM_ICONS = ["🕋", "🌟", "🕌", "🇸🇦", "🌴", "📿", "🌙", "🏆"];
const LETTERS = ["أ", "ب", "ج", "د"];
const OPT_COLORS = [
  "border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
  "border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100",
  "border-sky-400 bg-sky-50 text-sky-900 hover:bg-sky-100",
  "border-rose-400 bg-rose-50 text-rose-900 hover:bg-rose-100",
];
const TEAM_BG = [
  "from-emerald-600 to-ramadan-deep",
  "from-amber-500 to-orange-600",
];

function stealSeconds(sec: number): number {
  return Math.max(8, Math.round(sec / 2));
}

export default function TeamQuizPage() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const sound = useLessonSound(settings.sound);
  const [hydrated, setHydrated] = useState(false);
  const [game, setGame] = useState<GameState | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const [setup, setSetup] = useState({
    names: ["مجموعة زمزم", "مجموعة الصفا"] as [string, string],
    icons: ["🕋", "🌟"] as [string, string],
    count: 10,
    seconds: 20,
    starter: "random" as "0" | "1" | "random",
    timerOn: true,
  });

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.settings) {
          const norm = normalizeSettings(d.settings);
          setSettings(norm);
          setSetup((prev) => ({ ...prev, seconds: norm.competition.seconds }));
        }
      })
      .catch(() => {});

    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as GameState;
        if (parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
          setGame(parsed);
        }
      }
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (game) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [game, hydrated]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const remainingMs = useMemo(() => {
    if (!game || game.phase !== "question" || !game.timerOn) return null;
    if (game.pausedRemaining !== null) return game.pausedRemaining;
    if (!game.deadline) return null;
    return Math.max(0, game.deadline - now);
  }, [game, now]);

  useEffect(() => {
    if (
      game &&
      game.phase === "question" &&
      game.timerOn &&
      game.pausedRemaining === null &&
      game.deadline &&
      game.deadline - now <= 0
    ) {
      sound.playWrong();
      if (game.stealing) {
        setGame((prev) =>
          prev && prev.phase === "question" && prev.stealing
            ? {
                ...prev,
                phase: "result",
                finalChoice: null,
                message: "⏰ انتهى الوقت ولم تُجب المجموعتان",
                deadline: null,
                pausedRemaining: null,
              }
            : prev
        );
      } else {
        setGame((prev) => {
          if (!prev || prev.phase !== "question" || prev.stealing) return prev;
          const other: 0 | 1 = prev.turn === 0 ? 1 : 0;
          return {
            ...prev,
            turn: other,
            stealing: true,
            firstChoice: null,
            message: `⏰ انتهى الوقت — الفرصة الآن لـ ${prev.teams[other].icon} ${prev.teams[other].name} (5 نقاط)`,
            deadline: prev.timerOn
              ? Date.now() + 1000 * stealSeconds(prev.seconds)
              : null,
            pausedRemaining: null,
          };
        });
      }
    }
  }, [game, now, sound]);

  function startNewQuiz() {
    const picked = shuffle(COMPETITION_QUESTIONS).slice(0, setup.count);
    const questions: PreparedQuizQuestion[] = picked.map((q) => {
      const idxOrder = shuffle(q.options.map((_, i) => i));
      return {
        prompt: q.prompt,
        options: idxOrder.map((i) => q.options[i]),
        answer: idxOrder.indexOf(q.answer),
        explain: q.explain,
      };
    });

    const firstTurn: 0 | 1 =
      setup.starter === "0"
        ? 0
        : setup.starter === "1"
          ? 1
          : Math.random() < 0.5
            ? 0
            : 1;

    setGame({
      phase: "question",
      teams: [
        {
          name: setup.names[0].trim() || "المجموعة الأولى",
          icon: setup.icons[0],
          score: 0,
        },
        {
          name: setup.names[1].trim() || "المجموعة الثانية",
          icon: setup.icons[1],
          score: 0,
        },
      ],
      questions,
      index: 0,
      starter: firstTurn,
      turn: firstTurn,
      stealing: false,
      firstChoice: null,
      finalChoice: null,
      message: "",
      timerOn: setup.timerOn,
      seconds: setup.seconds,
      deadline: setup.timerOn ? Date.now() + 1000 * setup.seconds : null,
      pausedRemaining: null,
    });
    sound.playClick();
  }

  function handleOptionClick(optIdx: number) {
    if (!game || game.phase !== "question") return;
    const currentQ = game.questions[game.index];
    if (optIdx === currentQ.answer) {
      const pts = game.stealing ? 5 : 10;
      const nextTeams: [TeamState, TeamState] = [
        { ...game.teams[0] },
        { ...game.teams[1] },
      ];
      nextTeams[game.turn].score += pts;
      sound.playCorrect();
      setGame({
        ...game,
        phase: "result",
        teams: nextTeams,
        finalChoice: optIdx,
        message: `🎉 إجابة صحيحة لـ ${nextTeams[game.turn].icon} ${nextTeams[game.turn].name} (+${pts} نقاط)`,
        deadline: null,
        pausedRemaining: null,
      });
    } else if (!game.stealing) {
      const other: 0 | 1 = game.turn === 0 ? 1 : 0;
      sound.playWrong();
      setGame({
        ...game,
        turn: other,
        stealing: true,
        firstChoice: optIdx,
        message: `❌ إجابة غير صحيحة — الفرصة الآن لـ ${game.teams[other].icon} ${game.teams[other].name} (5 نقاط)`,
        deadline: game.timerOn
          ? Date.now() + 1000 * stealSeconds(game.seconds)
          : null,
        pausedRemaining: null,
      });
    } else {
      sound.playWrong();
      setGame({
        ...game,
        phase: "result",
        finalChoice: optIdx,
        message: "💡 لم تُجب المجموعتان بشكل صحيح — راجعوا الشرح معًا",
        deadline: null,
        pausedRemaining: null,
      });
    }
  }

  function handleNextQuestion() {
    if (!game) return;
    const nextIdx = game.index + 1;
    if (nextIdx >= game.questions.length) {
      sound.playComplete();
      setGame({
        ...game,
        phase: "finished",
        deadline: null,
        pausedRemaining: null,
      });
      return;
    }
    const nextStarter: 0 | 1 = game.starter === 0 ? 1 : 0;
    sound.playClick();
    setGame({
      ...game,
      phase: "question",
      index: nextIdx,
      starter: nextStarter,
      turn: nextStarter,
      stealing: false,
      firstChoice: null,
      finalChoice: null,
      message: "",
      deadline: game.timerOn ? Date.now() + 1000 * game.seconds : null,
      pausedRemaining: null,
    });
  }

  function adjustScore(teamIdx: 0 | 1, delta: number) {
    if (!game) return;
    const nextTeams: [TeamState, TeamState] = [
      { ...game.teams[0] },
      { ...game.teams[1] },
    ];
    nextTeams[teamIdx].score = Math.max(0, nextTeams[teamIdx].score + delta);
    setGame({ ...game, teams: nextTeams });
    sound.playClick();
  }

  if (!hydrated) return null;

  if (!game) {
    return (
      <main className="mx-auto min-h-screen max-w-3xl px-4 py-8">
        <section className="card animate-pop p-6 sm:p-8">
          <div className="text-center">
            <div className="text-6xl">👥🏆</div>
            <h1 className="mt-2 text-3xl font-black text-ramadan-deep">
              مسابقة الفصل بين مجموعتين (على السبورة)
            </h1>
            <p className="mt-1 font-bold text-slate-500">
              {settings.school.schoolName || DEFAULT_SCHOOL_NAME} • درس «
              {LESSON_TITLE_PLAIN}» — بدون أجهزة للطلاب
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {([0, 1] as const).map((idx) => (
              <div
                key={idx}
                className={`rounded-3xl bg-gradient-to-br ${TEAM_BG[idx]} p-4 text-white`}
              >
                <p className="font-black">
                  المجموعة {idx === 0 ? "الأولى" : "الثانية"}
                </p>
                <input
                  value={setup.names[idx]}
                  onChange={(e) => {
                    const next: [string, string] = [...setup.names];
                    next[idx] = e.target.value;
                    setSetup({ ...setup, names: next });
                  }}
                  maxLength={24}
                  className="mt-2 w-full rounded-xl bg-white px-3 py-2 text-lg font-black text-ramadan-deep outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1">
                  {TEAM_ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => {
                        const next: [string, string] = [...setup.icons];
                        next[idx] = ic;
                        setSetup({ ...setup, icons: next });
                      }}
                      className={`cursor-pointer rounded-lg px-2 py-1 text-xl ${
                        setup.icons[idx] === ic
                          ? "bg-white/90 ring-2 ring-white"
                          : "bg-white/20 hover:bg-white/40"
                      }`}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <label className="rounded-2xl border border-emerald-100 bg-white px-4 py-3">
              <span className="block font-black text-ramadan-deep">
                ❓ عدد الأسئلة
              </span>
              <select
                value={setup.count}
                onChange={(e) =>
                  setSetup({ ...setup, count: Number(e.target.value) })
                }
                className="mt-2 w-full rounded-xl border-2 border-emerald-200 px-3 py-2 font-bold outline-none focus:border-ramadan-green"
              >
                {[6, 8, 10, 12, 14, 16].map((n) => (
                  <option key={n} value={n}>
                    {n} أسئلة
                  </option>
                ))}
              </select>
            </label>

            <div className="rounded-2xl border border-emerald-100 bg-white px-4 py-3">
              <span className="flex items-center justify-between font-black text-ramadan-deep">
                <span>⏱️ زمن السؤال</span>
                <span className="text-sm text-slate-500">
                  {setup.timerOn ? `${setup.seconds} ث` : "بدون مؤقت"}
                </span>
              </span>
              <input
                type="range"
                min={10}
                max={60}
                step={5}
                disabled={!setup.timerOn}
                value={setup.seconds}
                onChange={(e) =>
                  setSetup({ ...setup, seconds: Number(e.target.value) })
                }
                className="mt-2 w-full accent-emerald-600"
              />
              <label className="mt-1 flex items-center gap-2 text-xs font-bold text-slate-500">
                <input
                  type="checkbox"
                  checked={setup.timerOn}
                  onChange={(e) =>
                    setSetup({ ...setup, timerOn: e.target.checked })
                  }
                />
                تفعيل المؤقت الزمني
              </label>
            </div>

            <label className="rounded-2xl border border-emerald-100 bg-white px-4 py-3">
              <span className="block font-black text-ramadan-deep">
                🎲 البداية لـ
              </span>
              <select
                value={setup.starter}
                onChange={(e) =>
                  setSetup({
                    ...setup,
                    starter: e.target.value as "0" | "1" | "random",
                  })
                }
                className="mt-2 w-full rounded-xl border-2 border-emerald-200 px-3 py-2 font-bold outline-none focus:border-ramadan-green"
              >
                <option value="random">قرعة عشوائية</option>
                <option value="0">{setup.names[0]}</option>
                <option value="1">{setup.names[1]}</option>
              </select>
            </label>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Link href="/teacher" className="btn-ghost">
              ↩ لوحة المعلم
            </Link>
            <button
              type="button"
              onClick={startNewQuiz}
              className="btn-primary px-8 py-4 text-xl"
            >
              🚀 ابدأ المسابقة على السبورة
            </button>
          </div>
        </section>
      </main>
    );
  }

  const currentQ = game.questions[game.index];
  const secsLeft =
    remainingMs !== null ? Math.ceil(remainingMs / 1000) : null;

  return (
    <div className="min-h-screen pattern-bg px-4 py-6 text-white">
      {game.phase === "finished" && <ConfettiOverlay />}

      <div className="mx-auto max-w-5xl space-y-5">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black">
              🏆 مسابقة «{LESSON_TITLE_PLAIN}»
            </h1>
            <p className="text-xs font-bold text-emerald-100">
              السؤال {Math.min(game.index + 1, game.questions.length)} من{" "}
              {game.questions.length}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={sound.toggleMute}
              className="cursor-pointer rounded-xl bg-white/15 px-3 py-2 font-black"
            >
              {sound.muted ? "🔇" : "🔊"}
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  game.phase === "finished" ||
                  window.confirm("إنهاء المسابقة الحالية وبدء إعداد جديد؟")
                ) {
                  setGame(null);
                }
              }}
              className="cursor-pointer rounded-xl bg-white/15 px-4 py-2 text-sm font-black hover:bg-white/25"
            >
              🔄 مسابقة جديدة
            </button>
            <Link
              href="/teacher"
              className="rounded-xl bg-white/15 px-4 py-2 text-sm font-black hover:bg-white/25"
            >
              ↩ لوحة المعلم
            </Link>
          </div>
        </header>

        {/* Two Teams Scoreboard */}
        <div className="grid gap-4 sm:grid-cols-2">
          {([0, 1] as const).map((tIdx) => {
            const team = game.teams[tIdx];
            const active = game.phase === "question" && game.turn === tIdx;
            return (
              <div
                key={tIdx}
                className={`rounded-3xl bg-gradient-to-br ${TEAM_BG[tIdx]} p-5 shadow-xl transition ${
                  active ? "scale-[1.02] ring-4 ring-ramadan-gold" : "opacity-90"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-black">
                      {team.icon} {team.name}
                    </p>
                    {active && (
                      <span className="mt-1 inline-block rounded-full bg-white/25 px-3 py-0.5 text-xs font-black">
                        👈 دور هذه المجموعة ({game.stealing ? "5 نقاط" : "10 نقاط"})
                      </span>
                    )}
                  </div>
                  <div className="text-center">
                    <p className="text-5xl font-black">{team.score}</p>
                    <div className="mt-1 flex gap-1">
                      <button
                        type="button"
                        onClick={() => adjustScore(tIdx, 5)}
                        className="cursor-pointer rounded bg-white/20 px-2 py-0.5 text-xs font-black hover:bg-white/35"
                        title="إضافة 5 نقاط تشجيعية"
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustScore(tIdx, -5)}
                        className="cursor-pointer rounded bg-white/20 px-2 py-0.5 text-xs font-black hover:bg-white/35"
                        title="خصم 5 نقاط"
                      >
                        -5
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Question or Finished View */}
        {game.phase !== "finished" ? (
          <section className="card p-6 text-slate-800 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-4">
              <span className="chip">
                {game.teams[game.turn].icon} الدور على:{" "}
                {game.teams[game.turn].name}
              </span>
              {secsLeft !== null && game.phase === "question" && (
                <div className="flex items-center gap-2">
                  <span
                    className={`text-3xl font-black ${
                      secsLeft <= 5
                        ? "animate-pulse text-rose-600"
                        : "text-ramadan-deep"
                    }`}
                  >
                    ⏱️ {secsLeft} ث
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (game.pausedRemaining !== null) {
                        setGame({
                          ...game,
                          deadline: Date.now() + game.pausedRemaining,
                          pausedRemaining: null,
                        });
                      } else if (remainingMs !== null) {
                        setGame({
                          ...game,
                          pausedRemaining: remainingMs,
                          deadline: null,
                        });
                      }
                    }}
                    className="btn-ghost px-3 py-1 text-xs"
                  >
                    {game.pausedRemaining !== null ? "▶️ استئناف" : "⏸ إيقاف مؤقت"}
                  </button>
                </div>
              )}
            </div>

            {game.message && (
              <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-center text-lg font-black text-amber-900">
                {game.message}
              </p>
            )}

            <h2 className="mt-5 text-center text-3xl font-black leading-relaxed text-ramadan-deep sm:text-4xl">
              {currentQ.prompt}
            </h2>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {currentQ.options.map((opt, idx) => {
                const disabledFirst =
                  game.phase === "question" && game.firstChoice === idx;
                const showCorrect =
                  game.phase === "result" && idx === currentQ.answer;
                const showDim =
                  game.phase === "result" && idx !== currentQ.answer;

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={game.phase !== "question" || disabledFirst}
                    onClick={() => handleOptionClick(idx)}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border-4 px-5 py-5 text-right text-2xl font-black transition ${
                      OPT_COLORS[idx % OPT_COLORS.length]
                    } ${
                      disabledFirst
                        ? "cursor-not-allowed line-through opacity-40"
                        : ""
                    } ${
                      showCorrect
                        ? "scale-[1.02] border-emerald-500 bg-emerald-100 ring-4 ring-emerald-300"
                        : ""
                    } ${showDim ? "opacity-50" : ""}`}
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/80 text-xl">
                      {showCorrect ? "✅" : LETTERS[idx]}
                    </span>
                    <span className="flex-1">{opt}</span>
                  </button>
                );
              })}
            </div>

            {game.phase === "result" && (
              <div className="mt-6 space-y-4">
                <p className="rounded-2xl bg-ramadan-sand px-4 py-3 text-center text-xl font-bold text-ramadan-deep">
                  💡 {currentQ.explain}
                </p>
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="btn-primary px-8 py-4 text-xl"
                  >
                    {game.index + 1 >= game.questions.length
                      ? "🏁 إعلان النتيجة النهائية"
                      : "السؤال التالي ⬅"}
                  </button>
                </div>
              </div>
            )}
          </section>
        ) : (
          <section className="card p-8 text-center text-slate-800">
            <div className="text-6xl">🎉🏆🎉</div>
            <h2 className="mt-3 text-4xl font-black text-ramadan-deep">
              {game.teams[0].score === game.teams[1].score
                ? "🤝 تعادل رائع بين المجموعتين!"
                : `الفائز: ${
                    game.teams[0].score > game.teams[1].score
                      ? `${game.teams[0].icon} ${game.teams[0].name}`
                      : `${game.teams[1].icon} ${game.teams[1].name}`
                  }!`}
            </h2>
            <p className="mt-2 text-xl font-bold text-slate-600">
              بارك الله في جميع أبطال درس «{LESSON_TITLE_PLAIN}»
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setGame(null)}
                className="btn-primary"
              >
                🔁 مسابقة جديدة
              </button>
              <Link href="/teacher" className="btn-ghost">
                ↩ العودة إلى لوحة المعلم
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
