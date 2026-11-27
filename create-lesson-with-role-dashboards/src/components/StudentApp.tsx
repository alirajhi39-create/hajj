"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  HERO_BADGE_TITLE,
  HERO_CHIPS,
  LESSON_NUMBER,
  LESSON_PAGES,
  LESSON_TITLE_VOCALIZED,
  MAX_TOTAL_SCORE,
  STATIONS,
  TOTAL_STATIONS,
  calcPercent,
  calcStars,
  getGradeLabel,
} from "@/lib/lesson";
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  soundAssetUrl,
  type GlobalSettings,
  type SoundMeta,
} from "@/lib/settings";
import { useLessonSound } from "@/lib/sound";
import {
  BookPagesModal,
  CertificateCard,
  ConfettiOverlay,
  HajjHeroIllustration,
} from "./HajjVisuals";
import {
  ProgressHeader,
  StationCard,
  type StationCompletion,
} from "./StationCard";

const PROGRESS_STORAGE_KEY = "alaroos-hajj-lesson8-progress-v1";

type SavedProgress = {
  attemptId: number | null;
  name: string;
  classroom: string;
  current: number;
  records: Record<number, StationCompletion>;
  startedAt: number;
};

async function postJson<T = Record<string, unknown>>(
  url: string,
  payload: unknown
): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function StudentLoginCard({
  busy,
  dbReady,
  classrooms,
  onBack,
  onSubmit,
}: {
  busy: boolean;
  dbReady: boolean;
  classrooms: string[];
  onBack: () => void;
  onSubmit: (name: string, classroom: string) => void;
}) {
  const [name, setName] = useState("");
  const [classroom, setClassroom] = useState(classrooms[0] ?? "شعبة أ");
  const [roster, setRoster] = useState<Array<{ id: number; name: string; classroom: string }>>(
    []
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (!classrooms.includes(classroom) && classrooms[0]) {
      setClassroom(classrooms[0]);
    }
  }, [classrooms, classroom]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/attempts/start?classroom=${encodeURIComponent(classroom)}`, {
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
  }, [classroom]);

  return (
    <section className="card mx-auto max-w-xl animate-pop p-6 sm:p-8">
      <div className="text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-ramadan-green to-ramadan-deep text-5xl shadow-lg">
          👦
        </div>
        <h2 className="mt-3 text-3xl font-black text-ramadan-deep">
          لوحة دخول الطالب — مَنْ بَطَلُنَا الْيَوْمَ؟
        </h2>
        <p className="mt-1 font-bold text-slate-500">
          اختر فصلك واكتب اسمك (أو اختره من القائمة) لنبدأ الرحلة ونحفظ نتيجتك للمعلم
        </p>
      </div>

      {!dbReady && (
        <p className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-800">
          ⚠️ قاعدة البيانات غير متصلة حاليًا؛ يمكنك اللعب لكن قد لا تُحفظ النتائج.
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const cleaned = name.trim().replace(/\s+/g, " ");
          if (cleaned.length < 2) {
            setError("اكتب اسمك الكامل من فضلك (حرفان على الأقل)");
            return;
          }
          setError("");
          onSubmit(cleaned, classroom);
        }}
        className="mt-6 space-y-5"
      >
        <div>
          <p className="mb-2 font-black text-ramadan-deep">🏫 الشعبة / الفصل</p>
          <div className="grid grid-cols-2 gap-3">
            {classrooms.map((cls, idx) => (
              <button
                key={cls}
                type="button"
                onClick={() => setClassroom(cls)}
                className={`cursor-pointer rounded-2xl border-2 px-4 py-3 text-xl font-black transition ${
                  classroom === cls
                    ? "border-ramadan-green bg-ramadan-green text-white shadow-lg"
                    : "border-emerald-200 bg-white text-ramadan-deep hover:bg-ramadan-mint"
                }`}
              >
                {idx === 0 ? "🅰️" : idx === 1 ? "🅱️" : "🏫"} {cls}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="student-name"
            className="mb-1 block font-black text-ramadan-deep"
          >
            ✏️ اسم الطالب
          </label>
          <input
            id="student-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثال: محمد عبدالله"
            autoComplete="name"
            maxLength={60}
            autoFocus
            className="w-full rounded-2xl border-2 border-emerald-200 bg-white px-4 py-3 text-xl font-bold outline-none transition focus:border-ramadan-green focus:ring-4 focus:ring-emerald-100"
          />
        </div>

        {roster.length > 0 && (
          <div className="rounded-2xl border border-emerald-100 bg-ramadan-mint/40 p-3">
            <p className="mb-2 text-xs font-black text-ramadan-deep">
              ⚡ أو اضغط على اسمك من قائمة {classroom}:
            </p>
            <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
              {roster.map((stu) => (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => setName(stu.name)}
                  className={`cursor-pointer rounded-xl border px-3 py-1 text-sm font-black transition ${
                    name.trim() === stu.name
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

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button type="button" className="btn-ghost" onClick={onBack}>
            ↩ رجوع
          </button>
          <button
            type="submit"
            className="btn-primary px-8"
            disabled={busy}
          >
            {busy ? "⏳ لحظة..." : "🕋 هيّا نبدأ الرحلة!"}
          </button>
        </div>
      </form>
    </section>
  );
}

export function StudentApp({
  dbReady,
  initialSettings,
}: {
  dbReady: boolean;
  initialSettings?: GlobalSettings;
}) {
  const [settings, setSettings] = useState<GlobalSettings>(
    initialSettings ?? DEFAULT_SETTINGS
  );
  const [customSounds, setCustomSounds] = useState<Record<string, string>>({});
  const sound = useLessonSound(settings.sound, customSounds);

  const [screen, setScreen] = useState<"hero" | "start" | "play" | "done">("hero");
  const [progress, setProgress] = useState<SavedProgress | null>(null);
  const [savedResume, setSavedResume] = useState<SavedProgress | null>(null);
  const [startingBusy, setStartingBusy] = useState(false);
  const [syncWarning, setSyncWarning] = useState(false);
  const [certName, setCertName] = useState("");
  const [completedAt, setCompletedAt] = useState<Date | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [bookModalOpen, setBookModalOpen] = useState(false);

  const playTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch("/api/sounds", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { sounds?: SoundMeta[] }) => {
        const map: Record<string, string> = {};
        for (const s of d.sounds ?? []) {
          map[s.key] = soundAssetUrl(s);
        }
        setCustomSounds(map);
      })
      .catch(() => {});

    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.settings) setSettings(normalizeSettings(d.settings));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedProgress;
        if (
          parsed &&
          typeof parsed.current === "number" &&
          parsed.current < TOTAL_STATIONS &&
          parsed.name
        ) {
          setSavedResume(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (screen === "play" && progress) {
      try {
        window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
      } catch {
        // ignore
      }
    }
  }, [screen, progress]);

  useEffect(() => {
    if (!showConfetti) return;
    const t = window.setTimeout(() => setShowConfetti(false), 7000);
    return () => window.clearTimeout(t);
  }, [showConfetti]);

  const totalScore = useMemo(() => {
    if (!progress) return 0;
    return Object.values(progress.records).reduce((sum, r) => sum + r.points, 0);
  }, [progress]);

  const doneIndexes = useMemo(() => {
    if (!progress) return [];
    return Object.keys(progress.records).map(Number);
  }, [progress]);

  async function handleStartJourney(name: string, classroom: string) {
    setStartingBusy(true);
    const resp = await postJson<{ ok?: boolean; attemptId?: number }>(
      "/api/attempts/start",
      { name, classroom }
    );
    setStartingBusy(false);
    if (!resp?.ok) setSyncWarning(true);

    const fresh: SavedProgress = {
      attemptId: resp?.ok && resp.attemptId ? resp.attemptId : null,
      name,
      classroom,
      current: 0,
      records: {},
      startedAt: Date.now(),
    };
    setProgress(fresh);
    setCertName(name);
    setScreen("play");
    sound.playClick();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleFinishJourney(finalProg: SavedProgress) {
    const durationSec = Math.max(
      1,
      Math.round((Date.now() - finalProg.startedAt) / 1000)
    );
    const finishedDate = new Date();
    setCompletedAt(finishedDate);
    setScreen("done");
    setShowConfetti(true);
    sound.playComplete();
    try {
      window.localStorage.removeItem(PROGRESS_STORAGE_KEY);
    } catch {
      // ignore
    }
    setSavedResume(null);
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (finalProg.attemptId) {
      const resp = await postJson(`/api/attempts/${finalProg.attemptId}/complete`, {
        certificateName: finalProg.name,
        durationSec,
      });
      if (!resp?.ok) setSyncWarning(true);
    }
  }

  async function handleCertNameBlur() {
    if (progress?.attemptId && certName.trim()) {
      await postJson(`/api/attempts/${progress.attemptId}/complete`, {
        certificateName: certName.trim(),
        durationSec: completedAt
          ? Math.max(1, Math.round((completedAt.getTime() - progress.startedAt) / 1000))
          : undefined,
      });
    }
  }

  const school = settings.school;

  return (
    <div className="min-h-screen">
      {/* Sticky Top Header */}
      <header className="no-print sticky top-0 z-40 border-b border-emerald-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              sound.stopSpeaking();
              setScreen("hero");
            }}
            className="flex cursor-pointer items-center gap-3 text-right"
          >
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-ramadan-green to-ramadan-deep text-2xl text-white shadow-lg shadow-emerald-900/20">
              🕋
            </div>
            <div className="leading-tight">
              <p className="text-base font-black text-ramadan-deep sm:text-lg">
                🕌 {school.schoolName}
              </p>
              <p className="text-xs font-bold text-slate-500 sm:text-sm">
                {school.subjectName} • الدرس {LESSON_NUMBER}
              </p>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBookModalOpen(true)}
              className="btn-ghost px-3 py-2 text-xs sm:text-sm"
              title="عرض نصوص الكتاب المدرسي ص 37–39"
            >
              📖 الكتاب
            </button>
            <Link
              href="/play"
              className="btn-ghost px-3 py-2 text-xs sm:text-sm"
              title="الانضمام إلى المسابقة المباشرة بالرمز"
            >
              🏆 المسابقة
            </Link>
            <button
              type="button"
              onClick={sound.toggleMute}
              className="btn-ghost px-3 py-2 text-xl"
              aria-label={sound.muted ? "تشغيل الصوت" : "كتم الصوت"}
              title={sound.muted ? "تشغيل الصوت" : "كتم الصوت"}
            >
              {sound.muted ? "🔇" : "🔊"}
            </button>
            <Link
              href="/teacher"
              className="btn-gold px-4 py-2 text-sm sm:text-base"
            >
              👨‍🏫 دخول المعلم
            </Link>
          </div>
        </div>
      </header>

      {showConfetti && <ConfettiOverlay />}
      <BookPagesModal
        open={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
        {screen === "hero" && (
          <div className="space-y-8">
            <section className="card relative overflow-hidden p-6 sm:p-10">
              <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-ramadan-gold/10" />
              <div className="pointer-events-none absolute -bottom-20 -right-16 h-64 w-64 rounded-full bg-ramadan-green/10" />

              <div className="relative grid items-center gap-8 lg:grid-cols-2">
                <div className="space-y-5 text-center lg:text-right">
                  <span className="inline-flex items-center gap-2 rounded-full bg-ramadan-mint px-4 py-1.5 text-sm font-black text-ramadan-deep">
                    📘 الدرس {LESSON_NUMBER} • {school.gradeName} • ص {LESSON_PAGES}
                  </span>

                  <h1 className="font-amiri text-5xl font-bold leading-tight text-ramadan-deep sm:text-6xl lg:text-7xl">
                    {LESSON_TITLE_VOCALIZED}
                  </h1>

                  <p className="text-lg font-bold leading-loose text-slate-600 sm:text-xl">
                    رحلة تعليمية تفاعلية من{" "}
                    <span className="rounded-lg bg-ramadan-gold/20 px-2 text-ramadan-gold-dark">
                      12 محطة
                    </span>
                    : اكتشف، العب، فكّر، وأجب… ثم احصل على شهادة{" "}
                    <span className="font-black text-ramadan-green">
                      «{HERO_BADGE_TITLE}»
                    </span>
                    !
                  </p>

                  <div className="flex flex-wrap justify-center gap-2 lg:justify-start">
                    {HERO_CHIPS.map((c) => (
                      <span key={c.label} className="chip px-3 py-1.5 text-sm">
                        <span className="text-lg">{c.icon}</span> {c.label}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2 lg:justify-start">
                    <button
                      type="button"
                      className="btn-primary px-8 py-4 text-xl"
                      onClick={() => {
                        setScreen("start");
                        sound.playClick();
                      }}
                    >
                      🚀 دخول الطالب وبدء الرحلة
                    </button>

                    {savedResume && (
                      <button
                        type="button"
                        className="btn-gold"
                        onClick={() => {
                          setProgress(savedResume);
                          setCertName(savedResume.name);
                          setScreen("play");
                          sound.playClick();
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        ▶️ متابعة رحلة {savedResume.name} (المحطة{" "}
                        {savedResume.current + 1})
                      </button>
                    )}

                    <Link href="/play" className="btn-ghost px-5 py-3 text-base">
                      📱 دخول المسابقة بالرمز
                    </Link>
                  </div>
                </div>

                <div className="relative mx-auto w-full max-w-md">
                  <HajjHeroIllustration className="h-auto w-full animate-float rounded-[2rem] shadow-xl shadow-emerald-900/10" />
                  <span className="absolute -right-3 -top-3 animate-twinkle text-4xl">
                    ✨
                  </span>
                  <span className="absolute -bottom-4 -left-2 animate-twinkle text-4xl [animation-delay:1s]">
                    ⭐
                  </span>
                </div>
              </div>
            </section>

            {/* 4 Pillars */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: "🔍",
                  title: "اكتشف",
                  text: "بطاقات شرح مبسطة لمعنى الحج وآية آل عمران وحديث الحج المبرور",
                },
                {
                  icon: "🎮",
                  title: "العب",
                  text: "تركيب التعريف والآية، سحب وإفلات الكلمات، وصح أم خطأ",
                },
                {
                  icon: "🇸🇦",
                  title: "رؤية ٢٠٣٠",
                  text: "نشاط برنامج خدمة ضيوف الرحمن وجهود المملكة في خدمة الحرمين",
                },
                {
                  icon: "🏆",
                  title: "احصل على الشهادة",
                  text: `شهادة «${HERO_BADGE_TITLE}» قابلة للطباعة والحفظ`,
                },
              ].map((item) => (
                <div key={item.title} className="card p-5 text-center">
                  <div className="text-4xl">{item.icon}</div>
                  <p className="mt-2 text-lg font-black text-ramadan-deep">
                    {item.title}
                  </p>
                  <p className="text-sm font-bold text-slate-500">{item.text}</p>
                </div>
              ))}
            </section>

            {/* Map of 12 Stations */}
            <section className="card p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xl font-black text-ramadan-deep">
                  🗺️ خريطة المحطات الاثنتي عشرة (ص ٣٧ – ٣٩)
                </p>
                <button
                  type="button"
                  onClick={() => setBookModalOpen(true)}
                  className="btn-ghost px-4 py-1.5 text-sm"
                >
                  📖 استعراض صفحات الكتاب (٣٧–٣٩)
                </button>
              </div>
              <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {STATIONS.map((st, idx) => (
                  <li
                    key={st.key}
                    className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-white px-3 py-2.5"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ramadan-mint text-sm font-black text-ramadan-deep">
                      {idx + 1}
                    </span>
                    <span className="text-2xl">{st.icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-extrabold text-slate-700">
                        {st.title}
                      </p>
                      <p className="text-xs font-bold text-slate-400">
                        {st.maxPoints} نقاط
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}

        {screen === "start" && (
          <StudentLoginCard
            busy={startingBusy}
            dbReady={dbReady}
            classrooms={school.classrooms}
            onBack={() => setScreen("hero")}
            onSubmit={(name, classroom) => void handleStartJourney(name, classroom)}
          />
        )}

        {screen === "play" && progress && (
          <div className="space-y-5" ref={playTopRef}>
            <ProgressHeader
              current={progress.current}
              total={TOTAL_STATIONS}
              doneIndexes={doneIndexes}
              score={totalScore}
              maxScore={MAX_TOTAL_SCORE}
              studentName={progress.name}
              onSelectDoneStation={(idx) => {
                setProgress((prev) => (prev ? { ...prev, current: idx } : prev));
                sound.playClick();
              }}
            />

            {syncWarning && (
              <p className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-800">
                ⚠️ تعذّر حفظ بعض البيانات على الخادم مؤقتًا — يمكنك متابعة الرحلة بشكل طبيعي.
              </p>
            )}

            <StationCard
              key={progress.current}
              station={STATIONS[progress.current]}
              index={progress.current}
              total={TOTAL_STATIONS}
              sound={sound}
              existingRecord={progress.records[progress.current]}
              onPrev={
                progress.current > 0
                  ? () => {
                      setProgress((prev) =>
                        prev
                          ? { ...prev, current: Math.max(0, prev.current - 1) }
                          : prev
                      );
                      sound.playClick();
                    }
                  : undefined
              }
              onComplete={(res) => {
                const stIdx = progress.current;
                const st = STATIONS[stIdx];
                setProgress((prev) =>
                  prev
                    ? {
                        ...prev,
                        records: { ...prev.records, [stIdx]: res },
                      }
                    : prev
                );
                if (progress.attemptId) {
                  postJson(`/api/attempts/${progress.attemptId}/station`, {
                    stationIndex: stIdx,
                    stationKey: st.key,
                    stationTitle: st.title,
                    correct: res.tries === 1,
                    tries: res.tries,
                    points: res.points,
                    maxPoints: st.maxPoints,
                    timeSec: res.timeSec,
                  }).then((resp) => {
                    if (!resp || !(resp as { ok?: boolean }).ok) {
                      setSyncWarning(true);
                    }
                  });
                }
              }}
              onNext={() => {
                if (!progress) return;
                const nextIdx = progress.current + 1;
                if (nextIdx >= TOTAL_STATIONS) {
                  void handleFinishJourney(progress);
                } else {
                  setProgress({ ...progress, current: nextIdx });
                  sound.playClick();
                  window.setTimeout(() => {
                    playTopRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }, 50);
                }
              }}
            />
          </div>
        )}

        {screen === "done" && progress && (
          <DoneSummaryView
            progress={progress}
            score={totalScore}
            completedAt={completedAt ?? new Date()}
            certName={certName}
            onCertNameChange={setCertName}
            onCertNameBlur={() => void handleCertNameBlur()}
            onPrint={() => window.print()}
            onRestart={() => {
              setProgress(null);
              setCompletedAt(null);
              setSyncWarning(false);
              setScreen("hero");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            syncError={syncWarning}
            school={school}
          />
        )}
      </main>

      <footer className="no-print mt-10 border-t border-emerald-100 bg-white/70 py-6 text-center text-sm font-bold text-slate-500">
        <p>
          🕋 {school.schoolName} • {school.gradeName} • الدرس {LESSON_NUMBER}:{" "}
          {LESSON_TITLE_VOCALIZED} • ص {LESSON_PAGES}
        </p>
        <p className="mt-2 flex justify-center gap-4">
          <Link
            href="/teacher"
            className="text-ramadan-green underline-offset-4 hover:underline"
          >
            لوحة المعلم
          </Link>
          <span>•</span>
          <Link
            href="/play"
            className="text-ramadan-green underline-offset-4 hover:underline"
          >
            المسابقة المباشرة
          </Link>
        </p>
      </footer>
    </div>
  );
}

function DoneSummaryView({
  progress,
  score,
  completedAt,
  certName,
  onCertNameChange,
  onCertNameBlur,
  onPrint,
  onRestart,
  syncError,
  school,
}: {
  progress: SavedProgress;
  score: number;
  completedAt: Date;
  certName: string;
  onCertNameChange: (v: string) => void;
  onCertNameBlur: () => void;
  onPrint: () => void;
  onRestart: () => void;
  syncError: boolean;
  school: GlobalSettings["school"];
}) {
  const percent = calcPercent(score, MAX_TOTAL_SCORE);
  const stars = calcStars(score, MAX_TOTAL_SCORE);
  const firstTryCount = Object.values(progress.records).filter(
    (r) => r.tries === 1
  ).length;
  const elapsedSec = Math.max(
    1,
    Math.round((completedAt.getTime() - progress.startedAt) / 1000)
  );
  const mins = Math.floor(elapsedSec / 60);

  return (
    <div className="space-y-6">
      <section className="card no-print animate-pop p-6 text-center sm:p-8">
        <div className="text-6xl">🎉🏆🎉</div>
        <h2 className="mt-3 text-3xl font-black text-ramadan-deep sm:text-4xl">
          مُبَارَكٌ يَا {progress.name}! أَتْمَمْتَ الرِّحْلَةَ
        </h2>
        <p className="mt-2 text-lg font-bold text-slate-600">
          أَصْبَحْتَ الآنَ{" "}
          <span className="font-black text-ramadan-green">
            {HERO_BADGE_TITLE}
          </span>{" "}
          — تَقْدِيرُكَ:{" "}
          <span className="font-black text-ramadan-gold-dark">
            {getGradeLabel(percent)}
          </span>
        </p>
        <p className="mt-2 text-4xl">{"⭐".repeat(stars)}</p>

        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          {[
            { label: "النِّقَاطُ", value: `${score} / ${MAX_TOTAL_SCORE}`, icon: "🏅" },
            { label: "النِّسْبَةُ", value: `${percent}%`, icon: "📊" },
            {
              label: "مِنْ أَوَّلِ مُحَاوَلَةٍ",
              value: `${firstTryCount} / ${TOTAL_STATIONS}`,
              icon: "🥇",
            },
            {
              label: "الْوَقْتُ",
              value: `${mins} د ${elapsedSec % 60} ث`,
              icon: "⏱️",
            },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-ramadan-mint p-4">
              <div className="text-2xl">{stat.icon}</div>
              <p className="text-2xl font-black text-ramadan-deep">{stat.value}</p>
              <p className="text-sm font-bold text-slate-500">{stat.label}</p>
            </div>
          ))}
        </div>

        {syncError && (
          <p className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-800">
            ⚠️ لم يتم حفظ بعض النتائج على الخادم. يمكنك طباعة الشهادة الآن وإبلاغ المعلم.
          </p>
        )}

        <div className="mt-6 flex flex-col items-center gap-3">
          <label htmlFor="cert-name" className="font-black text-ramadan-deep">
            ✍️ الاسم كما سيظهر في الشهادة
          </label>
          <input
            id="cert-name"
            value={certName}
            onChange={(e) => onCertNameChange(e.target.value)}
            onBlur={onCertNameBlur}
            maxLength={60}
            className="w-full max-w-md rounded-2xl border-2 border-emerald-200 px-4 py-3 text-center text-xl font-bold outline-none focus:border-ramadan-green focus:ring-4 focus:ring-emerald-100"
          />

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button type="button" className="btn-primary" onClick={onPrint}>
              🖨️ طباعة الشهادة / حفظ PDF
            </button>
            <button type="button" className="btn-ghost" onClick={onRestart}>
              🔁 رحلة جديدة
            </button>
          </div>
        </div>
      </section>

      <CertificateCard
        name={certName}
        classroom={progress.classroom}
        score={score}
        maxScore={MAX_TOTAL_SCORE}
        date={completedAt}
        schoolName={school.schoolName}
        subjectName={school.subjectName}
        gradeName={school.gradeName}
        teacherName={school.teacherName}
        principalName={school.principalName}
      />

      <section className="card no-print p-6">
        <p className="mb-3 text-xl font-black text-ramadan-deep">
          📋 مُلَخَّصُ أَدَائِكَ فِي المَحَطَّاتِ الاِثْنَتَيْ عَشْرَةَ
        </p>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {STATIONS.map((st, idx) => {
            const rec = progress.records[idx];
            return (
              <li
                key={st.key}
                className="flex items-center justify-between rounded-2xl border border-emerald-100 bg-white px-3 py-2"
              >
                <span className="flex items-center gap-2 font-extrabold text-slate-700">
                  <span className="text-xl">{st.icon}</span> {st.title}
                </span>
                <span className="chip">
                  {rec ? `${rec.points}/${st.maxPoints}` : "—"}{" "}
                  {rec?.tries === 1 ? "🥇" : ""}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
