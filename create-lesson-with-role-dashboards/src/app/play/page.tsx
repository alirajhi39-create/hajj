"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LESSON_TITLE_PLAIN } from "@/lib/lesson";
import { DEFAULT_SETTINGS, normalizeSettings } from "@/lib/settings";
import { useLessonSound } from "@/lib/sound";

type PlayerSession = {
  code: string;
  playerId: number;
  name: string;
  team: string;
};

type PlayerCompView = {
  code: string;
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
  players: Array<{
    id: number;
    name: string;
    team: string;
    score: number;
    rank: number;
  }>;
  me: {
    id: number;
    name: string;
    team: string;
    score: number;
    rank: number;
    answer: {
      optionIndex: number;
      correct: boolean;
      points: number;
    } | null;
  } | null;
};

const PLAYER_STORAGE_KEY = "hajj_live_player_v1";
const LETTERS = ["أ", "ب", "ج", "د"];
const OPT_CLS = [
  "border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
  "border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100",
  "border-sky-400 bg-sky-50 text-sky-900 hover:bg-sky-100",
  "border-rose-400 bg-rose-50 text-rose-900 hover:bg-rose-100",
];

export default function PlayCompetitionPage() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const sound = useLessonSound(settings.sound);
  const [hydrated, setHydrated] = useState(false);
  const [session, setSession] = useState<PlayerSession | null>(null);
  const [comp, setComp] = useState<PlayerCompView | null>(null);
  const [form, setForm] = useState({
    code: "",
    name: "",
    team: "شعبة أ",
  });
  const [codePreview, setCodePreview] = useState<{
    loading: boolean;
    notFound: boolean;
    finished: boolean;
    allowedClassrooms: string[] | null;
  }>({
    loading: false,
    notFound: false,
    finished: false,
    allowedClassrooms: null,
  });
  const [roster, setRoster] = useState<
    Array<{ id: number; name: string; classroom: string }>
  >([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const clockOffsetRef = useRef(0);
  const prevStatusRef = useRef<string | null>(null);

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.settings) {
          const norm = normalizeSettings(d.settings);
          setSettings(norm);
          setForm((prev) => ({
            ...prev,
            team: norm.school.classrooms[0] ?? "شعبة أ",
          }));
        }
      })
      .catch(() => {});

    try {
      const urlCode = new URLSearchParams(window.location.search)
        .get("code")
        ?.replace(/\D/g, "")
        .slice(0, 4);
      if (urlCode) {
        setForm((prev) => ({ ...prev, code: urlCode }));
      }

      const saved = window.localStorage.getItem(PLAYER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as PlayerSession;
        if (parsed?.code && parsed?.playerId && (!urlCode || urlCode === parsed.code)) {
          setSession(parsed);
        }
      }
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  // Live preview of competition classrooms as soon as 4-digit code is entered
  useEffect(() => {
    if (session) return;
    const clean = form.code.trim();
    if (!/^\d{4}$/.test(clean)) {
      setCodePreview({
        loading: false,
        notFound: false,
        finished: false,
        allowedClassrooms: null,
      });
      return;
    }

    let cancelled = false;
    setCodePreview((prev) => ({ ...prev, loading: true, notFound: false }));
    fetch(`/api/competitions/${encodeURIComponent(clean)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (res.status === 404) {
          if (!cancelled) {
            setCodePreview({
              loading: false,
              notFound: true,
              finished: false,
              allowedClassrooms: null,
            });
          }
          return;
        }
        const d = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          competition?: PlayerCompView;
        };
        if (cancelled) return;
        if (d?.ok && d.competition) {
          const allowed =
            d.competition.allowedClassrooms &&
            d.competition.allowedClassrooms.length > 0
              ? d.competition.allowedClassrooms
              : settings.school.classrooms;
          setCodePreview({
            loading: false,
            notFound: false,
            finished: d.competition.status === "finished",
            allowedClassrooms: allowed,
          });
          setForm((prev) =>
            allowed.includes(prev.team)
              ? prev
              : { ...prev, team: allowed[0] ?? prev.team }
          );
        } else {
          setCodePreview({
            loading: false,
            notFound: false,
            finished: false,
            allowedClassrooms: null,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCodePreview({
            loading: false,
            notFound: false,
            finished: false,
            allowedClassrooms: null,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [form.code, session, settings.school.classrooms]);

  // Load classroom student roster for quick-tap name selection
  useEffect(() => {
    if (session || !form.team) return;
    let cancelled = false;
    fetch(`/api/attempts/start?classroom=${encodeURIComponent(form.team)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && Array.isArray(d?.roster)) {
          setRoster(d.roster);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [form.team, session]);

  const pollComp = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(
        `/api/competitions/${encodeURIComponent(
          session.code
        )}?playerId=${session.playerId}`,
        { cache: "no-store" }
      );
      if (res.status === 404) {
        setSession(null);
        window.localStorage.removeItem(PLAYER_STORAGE_KEY);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        serverNow?: string;
        competition?: PlayerCompView;
      };
      if (res.ok && data.ok && data.competition) {
        if (data.serverNow) {
          clockOffsetRef.current =
            new Date(data.serverNow).getTime() - Date.now();
        }
        setComp(data.competition);
      }
    } catch {
      // ignore
    }
  }, [session]);

  useEffect(() => {
    if (!session) return;
    void pollComp();
    const id = window.setInterval(() => void pollComp(), 1500);
    return () => window.clearInterval(id);
  }, [session, pollComp]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const st = comp?.status;
    if (st && st !== prevStatusRef.current) {
      if (prevStatusRef.current) {
        if (st === "reveal") {
          if (comp?.me?.answer?.correct) sound.playCorrect();
          else sound.playWrong();
        }
        if (st === "finished") sound.playComplete();
      }
      prevStatusRef.current = st;
    }
  }, [comp, sound]);

  const remainingMs = useMemo(() => {
    if (!comp?.questionStartedAt || comp.status !== "question") return 0;
    const startMs = new Date(comp.questionStartedAt).getTime();
    return Math.max(
      0,
      comp.questionSeconds * 1000 - (now + clockOffsetRef.current - startMs)
    );
  }, [comp, now]);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    const code = form.code.trim();
    const name = form.name.trim().replace(/\s+/g, " ");
    if (!/^\d{4}$/.test(code)) {
      setError("اكتب رمز المسابقة المكوّن من 4 أرقام كما يظهر على السبورة");
      return;
    }
    if (name.length < 2) {
      setError("اكتب اسمك من فضلك");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const res = await fetch(
        `/api/competitions/${encodeURIComponent(code)}/join`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, team: form.team }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        playerId?: number;
        team?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.playerId) {
        throw new Error(data.error || "تعذر الانضمام");
      }
      const assignedTeam = data.team || form.team;
      const nextSession: PlayerSession = {
        code,
        playerId: data.playerId,
        name,
        team: assignedTeam,
      };
      try {
        window.localStorage.setItem(
          PLAYER_STORAGE_KEY,
          JSON.stringify(nextSession)
        );
      } catch {
        // ignore
      }
      setSession(nextSession);
      sound.playClick();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر الانضمام");
    } finally {
      setBusy(false);
    }
  }

  async function submitOption(optIdx: number) {
    if (!session || !comp || comp.status !== "question" || comp.me?.answer || busy) {
      return;
    }
    setBusy(true);
    sound.playClick();
    try {
      const res = await fetch(
        `/api/competitions/${encodeURIComponent(session.code)}/answer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            playerId: session.playerId,
            optionIndex: optIdx,
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok && data.error) setError(data.error);
      else setError("");
      await pollComp();
    } finally {
      setBusy(false);
    }
  }

  if (!hydrated) return null;

  if (!session) {
    const activeChoices =
      codePreview.allowedClassrooms && codePreview.allowedClassrooms.length > 0
        ? codePreview.allowedClassrooms
        : settings.school.classrooms;
    const isSingleRoomLocked =
      codePreview.allowedClassrooms !== null &&
      codePreview.allowedClassrooms.length === 1;

    return (
      <main className="grid min-h-screen place-items-center px-4 py-8">
        <section className="card w-full max-w-md animate-pop p-7">
          <div className="text-center">
            <div className="text-6xl">🏆</div>
            <h1 className="mt-2 text-3xl font-black text-ramadan-deep">
              مسابقة {LESSON_TITLE_PLAIN}
            </h1>
            <p className="mt-1 text-sm font-bold text-slate-500">
              {settings.school.schoolName} • اكتب الرمز الظاهر على السبورة
            </p>
          </div>

          <form onSubmit={(e) => void handleJoin(e)} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="play-code"
                className="mb-1 block font-black text-ramadan-deep"
              >
                🔢 رمز المسابقة
              </label>
              <input
                id="play-code"
                inputMode="numeric"
                maxLength={4}
                value={form.code}
                onChange={(e) => {
                  setError("");
                  setForm({
                    ...form,
                    code: e.target.value.replace(/\D/g, ""),
                  });
                }}
                placeholder="4827"
                dir="ltr"
                className="w-full rounded-2xl border-2 border-emerald-200 px-4 py-3 text-center text-3xl font-black tracking-[0.4em] outline-none focus:border-ramadan-green focus:ring-4 focus:ring-emerald-100"
              />
              {codePreview.loading && (
                <p className="mt-1.5 text-center text-xs font-bold text-slate-400">
                  ⏳ جارٍ التحقق من رمز المسابقة...
                </p>
              )}
              {codePreview.notFound && (
                <p className="mt-1.5 rounded-xl bg-rose-50 px-3 py-1.5 text-center text-xs font-bold text-rose-700">
                  ⚠️ لم يتم العثور على مسابقة بهذا الرمز — تأكد من الأرقام الأربعة على السبورة.
                </p>
              )}
              {codePreview.finished && (
                <p className="mt-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-center text-xs font-bold text-amber-800">
                  ⚠️ هذه المسابقة انتهت بالفعل.
                </p>
              )}
            </div>

            {/* Classroom Display: Auto-locked if teacher selected 1 classroom, or filtered choices */}
            <div>
              <p className="mb-2 font-black text-ramadan-deep">🏫 الشعبة</p>
              {isSingleRoomLocked ? (
                <div className="rounded-2xl border-2 border-ramadan-green bg-ramadan-mint px-4 py-3 text-center">
                  <p className="text-lg font-black text-ramadan-deep">
                    🎯 {activeChoices[0]}
                  </p>
                  <p className="text-xs font-bold text-ramadan-green">
                    المسابقة مخصصة لطلاب هذه الشعبة تلقائيًا
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {activeChoices.map((cls, idx) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setForm({ ...form, team: cls })}
                      className={`cursor-pointer rounded-2xl border-2 px-4 py-3 text-xl font-black transition ${
                        form.team === cls
                          ? "border-ramadan-green bg-ramadan-green text-white shadow-lg"
                          : "border-emerald-200 bg-white text-ramadan-deep"
                      }`}
                    >
                      {idx === 0 ? "🅰️" : idx === 1 ? "🅱️" : "🏫"} {cls}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="play-name"
                className="mb-1 block font-black text-ramadan-deep"
              >
                ✏️ اسمك
              </label>
              <input
                id="play-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                maxLength={40}
                placeholder="مثال: محمد عبدالله"
                className="w-full rounded-2xl border-2 border-emerald-200 px-4 py-3 text-xl font-bold outline-none focus:border-ramadan-green focus:ring-4 focus:ring-emerald-100"
              />
            </div>

            {roster.length > 0 && (
              <div className="rounded-2xl border border-emerald-100 bg-ramadan-mint/40 p-3">
                <p className="mb-1.5 text-xs font-black text-ramadan-deep">
                  ⚡ أو اختر اسمك من قائمة {form.team}:
                </p>
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {roster.map((stu) => (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => setForm({ ...form, name: stu.name })}
                      className={`cursor-pointer rounded-xl border px-2.5 py-1 text-xs font-black transition ${
                        form.name.trim() === stu.name
                          ? "border-ramadan-green bg-ramadan-green text-white"
                          : "border-emerald-200 bg-white text-ramadan-deep hover:bg-emerald-50"
                      }`}
                    >
                      {stu.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p className="rounded-xl bg-rose-50 px-4 py-2 font-bold text-rose-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || codePreview.notFound || codePreview.finished}
              className="btn-primary w-full py-4 text-xl"
            >
              {busy ? "⏳ جارٍ الانضمام..." : "🚀 انضم إلى المسابقة"}
            </button>
          </form>

          <p className="mt-5 text-center">
            <Link
              href="/"
              className="font-bold text-ramadan-green underline-offset-4 hover:underline"
            >
              ↩ العودة إلى رحلة الدرس
            </Link>
          </p>
        </section>
      </main>
    );
  }

  const me = comp?.me ?? null;
  const secsLeft = Math.ceil(remainingMs / 1000);
  const ratio =
    comp?.status === "question"
      ? remainingMs / (comp.questionSeconds * 1000)
      : 0;

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-6">
      <header className="mb-4 flex items-center justify-between rounded-2xl bg-white/90 px-4 py-3 shadow-xs">
        <div>
          <p className="font-black text-ramadan-deep">👋 {session.name}</p>
          <p className="text-xs font-bold text-slate-500">
            {session.team} • الرمز {session.code}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-left">
            <p className="text-2xl font-black text-ramadan-gold-dark">
              {me?.score ?? 0} نقطة
            </p>
            <p className="text-xs font-bold text-slate-500">
              {me ? `الترتيب #${me.rank}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              window.localStorage.removeItem(PLAYER_STORAGE_KEY);
              setSession(null);
              setComp(null);
            }}
            className="cursor-pointer rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-black text-slate-600"
          >
            خروج
          </button>
        </div>
      </header>

      {!comp && (
        <p className="card p-6 text-center text-xl font-black text-ramadan-deep">
          ⏳ جارٍ الاتصال بالمسابقة...
        </p>
      )}

      {comp?.status === "lobby" && (
        <section className="card p-8 text-center">
          <div className="animate-float text-6xl">🕋</div>
          <h2 className="mt-3 text-2xl font-black text-ramadan-deep">
            تم تسجيلك في {session.team}! بانتظار أن يبدأ المعلم المسابقة
          </h2>
          <p className="mt-2 font-bold text-slate-500">
            👥 {comp.players.length} مشارك حتى الآن
          </p>
        </section>
      )}

      {comp?.status === "question" && comp.question && (
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="chip">
              ❓ {comp.currentIndex + 1} / {comp.totalQuestions}
            </span>
            <span
              className={`text-3xl font-black ${
                secsLeft <= 5
                  ? "animate-pulse text-rose-600"
                  : "text-ramadan-deep"
              }`}
            >
              ⏱️ {secsLeft}
            </span>
          </div>

          <div className="h-2 bg-slate-100">
            <div
              className="h-full bg-gradient-to-l from-ramadan-green to-ramadan-gold transition-all duration-200"
              style={{ width: `${ratio * 100}%` }}
            />
          </div>

          <div className="p-4">
            <h2 className="text-center text-2xl font-black leading-relaxed text-ramadan-deep">
              {comp.question.prompt}
            </h2>

            {me?.answer ? (
              <div className="mt-6 rounded-2xl bg-emerald-50 p-5 text-center">
                <div className="text-4xl">📨</div>
                <p className="mt-2 text-xl font-black text-emerald-800">
                  تم استلام إجابتك! بانتظار كشف النتيجة على السبورة
                </p>
              </div>
            ) : (
              <div className="mt-5 grid gap-3">
                {comp.question.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={busy || remainingMs <= 0}
                    onClick={() => void submitOption(idx)}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border-4 px-4 py-4 text-right text-xl font-black transition active:scale-95 disabled:opacity-60 ${
                      OPT_CLS[idx % OPT_CLS.length]
                    }`}
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/80 text-lg">
                      {LETTERS[idx]}
                    </span>
                    <span>{opt}</span>
                  </button>
                ))}
                {remainingMs <= 0 && (
                  <p className="text-center font-bold text-rose-600">
                    ⏰ انتهى وقت هذا السؤال
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {comp?.status === "reveal" && comp.question && (
        <section
          className={`card p-6 text-center ${
            me?.answer?.correct ? "border-emerald-300" : "border-rose-200"
          }`}
        >
          <div className="text-6xl">
            {me?.answer ? (me.answer.correct ? "🎉" : "💪") : "⏰"}
          </div>
          <h2 className="mt-2 text-2xl font-black text-ramadan-deep">
            {me?.answer
              ? me.answer.correct
                ? `إجابة صحيحة! +${me.answer.points} نقطة`
                : "إجابة غير صحيحة هذه المرة"
              : "لم تُجب في الوقت المحدد"}
          </h2>

          {comp.question.answer !== null && (
            <p className="mt-3 rounded-2xl bg-ramadan-sand px-4 py-3 text-lg font-bold text-ramadan-deep">
              ✅ الإجابة الصحيحة: {comp.question.options[comp.question.answer]}
            </p>
          )}

          {comp.question.explain && (
            <p className="mt-2 text-sm font-bold text-slate-500">
              💡 {comp.question.explain}
            </p>
          )}

          <p className="mt-4 font-black text-ramadan-gold-dark">
            مجموعك: {me?.score ?? 0} • ترتيبك: #{me?.rank ?? "—"} من{" "}
            {comp.players.length}
          </p>
          <p className="mt-1 text-sm font-bold text-slate-400">
            بانتظار السؤال التالي...
          </p>
        </section>
      )}

      {comp?.status === "finished" && (
        <section className="card p-6 text-center">
          <div className="text-6xl">{me && me.rank <= 3 ? "🏆" : "🕋"}</div>
          <h2 className="mt-2 text-2xl font-black text-ramadan-deep">
            انتهت المسابقة!
          </h2>
          <p className="mt-2 text-xl font-black text-ramadan-gold-dark">
            ترتيبك: #{me?.rank ?? "—"} من {comp.players.length} •{" "}
            {me?.score ?? 0} نقطة
          </p>

          <ol className="mt-4 space-y-1.5 text-right">
            {comp.players.slice(0, 5).map((p, idx) => (
              <li
                key={p.id}
                className={`flex justify-between rounded-xl px-3 py-2 font-bold ${
                  p.id === me?.id ? "bg-ramadan-mint" : "bg-slate-50"
                }`}
              >
                <span>
                  {["🥇", "🥈", "🥉"][idx] ?? `${idx + 1}.`} {p.name}
                </span>
                <span className="font-black text-ramadan-deep">
                  {p.score} نقطة
                </span>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                window.localStorage.removeItem(PLAYER_STORAGE_KEY);
                setSession(null);
                setComp(null);
              }}
              className="btn-gold"
            >
              🔢 الانضمام لمسابقة أخرى
            </button>
            <Link href="/" className="btn-ghost">
              🏠 صفحة الدرس
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
