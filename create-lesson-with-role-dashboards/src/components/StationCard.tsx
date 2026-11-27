"use client";

import { useMemo, useRef, useState } from "react";
import {
  STATIONS,
  VISION_2030_PARAGRAPHS,
  calcPoints,
  randomPraise,
  randomRetry,
  shuffle,
  type LearnBlock,
  type Station,
} from "@/lib/lesson";
import { ttsSlotKey } from "@/lib/settings";
import type { LessonSoundController } from "@/lib/sound";

export type StationCompletion = {
  points: number;
  tries: number;
  timeSec: number;
};

type FeedbackMsg = {
  kind: "ok" | "bad" | "info";
  text: string;
} | null;

const OPTION_LETTERS = ["أ", "ب", "ج", "د"];

export function ProgressHeader({
  current,
  total,
  doneIndexes,
  score,
  maxScore,
  studentName,
  onSelectDoneStation,
}: {
  current: number;
  total: number;
  doneIndexes: number[];
  score: number;
  maxScore: number;
  studentName: string;
  onSelectDoneStation?: (idx: number) => void;
}) {
  const pct = Math.round((doneIndexes.length / total) * 100);

  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-black text-ramadan-deep">
        <span>👋 أَهْلًا {studentName}</span>
        <span>
          📍 المَحَطَّةُ {current + 1} مِنْ {total}
        </span>
        <span>
          ⭐ النِّقَاطُ: {score} / {maxScore}
        </span>
        <span>{pct}% مُكْتَمِل</span>
      </div>

      <div className="mt-3 h-4 overflow-hidden rounded-full bg-emerald-100">
        <div
          className="h-full rounded-full bg-gradient-to-l from-ramadan-green via-emerald-400 to-ramadan-gold transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {STATIONS.map((st, idx) => {
          const isDone = doneIndexes.includes(idx);
          const isCurrent = idx === current;
          return (
            <button
              key={st.key}
              type="button"
              disabled={!isDone && !isCurrent}
              onClick={() => {
                if ((isDone || isCurrent) && onSelectDoneStation) {
                  onSelectDoneStation(idx);
                }
              }}
              title={`${idx + 1}. ${st.title}`}
              className={`grid h-9 w-9 place-items-center rounded-full text-base font-black transition ${
                isDone
                  ? "cursor-pointer bg-ramadan-gold text-white hover:scale-105"
                  : isCurrent
                    ? "animate-pulse-soft bg-ramadan-green text-white"
                    : "bg-slate-100 text-slate-400"
              }`}
            >
              {isDone ? "✓" : st.icon}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FeedbackBanner({ feedback }: { feedback: FeedbackMsg }) {
  if (!feedback) return null;
  const style =
    feedback.kind === "ok"
      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
      : feedback.kind === "bad"
        ? "border-orange-300 bg-orange-50 text-orange-900"
        : "border-sky-200 bg-sky-50 text-sky-900";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-pop rounded-2xl border-2 px-4 py-3 text-lg font-bold leading-relaxed ${style}`}
    >
      {feedback.text}
    </div>
  );
}

function HajjJourneyVisual() {
  const steps = [
    { icon: "🕋", title: "مَكَّةُ المُكَرَّمَةُ", sub: "التَّوَجُّهُ إِلَى بَيْتِ اللهِ" },
    { icon: "🗓️", title: "أَشْهُرُ الحَجِّ", sub: "فِي الوَقْتِ المَحَدَّدِ شَرْعًا" },
    { icon: "🚶", title: "أَدَاءُ المَنَاسِكِ", sub: "طَوَافٌ وَسَعْيٌ وَوُقُوفٌ بِعَرَفَةَ" },
    { icon: "💚", title: "تَقَرُّبًا إِلَى اللهِ", sub: "إِخْلَاصًا وَمُتَابَعَةً لِلنَّبِيِّ ﷺ" },
  ];

  return (
    <div className="rounded-3xl bg-gradient-to-l from-ramadan-deep via-ramadan-green to-amber-600 p-4 text-white shadow-inner sm:p-6">
      <p className="mb-4 text-center text-lg font-extrabold drop-shadow">
        🧭 خُطُوَاتُ مَعْنَى حَجِّ بَيْتِ اللهِ الحَرَامِ
      </p>
      <div className="grid gap-3 sm:grid-cols-4">
        {steps.map((step, i) => (
          <div
            key={step.title}
            className="relative rounded-2xl bg-white/18 px-3 py-3 text-center backdrop-blur-xs"
          >
            <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-ramadan-gold text-xs font-black text-ramadan-deep">
              {i + 1}
            </span>
            <div className="text-3xl">{step.icon}</div>
            <p className="mt-1 font-extrabold">{step.title}</p>
            <p className="text-xs font-bold text-amber-100">{step.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function LearnBlockRenderer({ block }: { block: LearnBlock }) {
  switch (block.kind) {
    case "text":
      return (
        <p className="text-xl font-bold leading-loose text-slate-700">
          {block.text}
        </p>
      );
    case "highlight":
      return (
        <div className="rounded-3xl border-2 border-ramadan-gold/60 bg-ramadan-sand p-5">
          <p className="text-sm font-black text-ramadan-gold-dark">{block.title}</p>
          <p className="mt-1 text-2xl font-black leading-relaxed text-ramadan-deep">
            {block.text}
          </p>
        </div>
      );
    case "list":
      return (
        <div className="rounded-3xl border border-emerald-100 bg-white p-5">
          {block.title && (
            <p className="mb-3 text-lg font-black text-ramadan-deep">
              {block.title}
            </p>
          )}
          <ul className="space-y-2.5">
            {block.items.map((item) => (
              <li
                key={item}
                className="rounded-2xl bg-ramadan-mint/60 px-4 py-2.5 text-lg font-bold leading-relaxed text-slate-800"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      );
    case "quran":
      return (
        <div className="rounded-3xl border-2 border-emerald-300 bg-gradient-to-b from-emerald-50 to-white p-6 text-center shadow-xs">
          <p className="text-sm font-black text-ramadan-green">قَالَ اللهُ تَعَالَى:</p>
          <p className="quran-text mt-3 text-3xl font-bold leading-[2.1] text-ramadan-deep sm:text-4xl">
            {block.text}
          </p>
          <p className="mt-3 inline-block rounded-full bg-ramadan-mint px-4 py-1 text-sm font-black text-ramadan-deep">
            📖 {block.source}
          </p>
        </div>
      );
    case "hadith":
      return (
        <div className="rounded-3xl border-2 border-ramadan-gold/70 bg-gradient-to-b from-amber-50 to-white p-6 text-center shadow-xs">
          <p className="text-sm font-black text-ramadan-gold-dark">
            قَالَ رَسُولُ اللهِ ﷺ:
          </p>
          <p className="quran-text mt-3 text-3xl font-bold leading-[2] text-ramadan-deep sm:text-4xl">
            {block.text}
          </p>
          <p className="mt-3 inline-block rounded-full bg-amber-100 px-4 py-1 text-sm font-black text-amber-900">
            📜 {block.source}
          </p>
        </div>
      );
    case "light":
      return (
        <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-ramadan-gold bg-gradient-to-l from-amber-50 via-ramadan-sand to-white p-5 sm:flex-row">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-ramadan-gold text-3xl text-white shadow">
            💡
          </div>
          <div>
            <p className="text-sm font-black text-ramadan-gold-dark">إِضَاءَة</p>
            <p className="mt-1 text-xl font-black leading-relaxed text-ramadan-deep">
              {block.text}
            </p>
          </div>
        </div>
      );
    case "hajj-journey":
      return <HajjJourneyVisual />;
    case "vision2030":
      return (
        <div className="space-y-3 rounded-3xl border-2 border-emerald-200 bg-white p-5">
          <p className="text-lg font-black text-ramadan-deep">{block.title}</p>
          {block.paragraphs.map((p, idx) => (
            <p key={idx} className="text-lg font-bold leading-loose text-slate-700">
              {p}
            </p>
          ))}
          <p className="text-xs font-bold text-slate-400">{block.footnote}</p>
        </div>
      );
  }
}

function LearnStationView({
  station,
  sound,
  onComplete,
}: {
  station: Extract<Station, { type: "learn" }>;
  sound: LessonSoundController;
  onComplete: (res: { points: number; tries: number }) => void;
}) {
  const [done, setDone] = useState(false);
  const slotKey = ttsSlotKey(station.key);

  return (
    <div className="space-y-5">
      {sound.canListen(slotKey) && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => sound.speak(station.tts, slotKey)}
            className="btn-gold px-4 py-2 text-base"
          >
            🔊 اسْتَمِعْ إِلَى الشَّرْحِ
          </button>
          <button
            type="button"
            onClick={sound.stopSpeaking}
            className="btn-ghost px-3 py-2 text-sm"
          >
            ⏹ إيقاف الصوت
          </button>
        </div>
      )}

      <div className="space-y-4">
        {station.blocks.map((block, idx) => (
          <LearnBlockRenderer key={idx} block={block} />
        ))}
      </div>

      {!done && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            className="btn-primary px-8 py-3.5 text-xl"
            onClick={() => {
              setDone(true);
              sound.stopSpeaking();
              sound.playCorrect();
              onComplete({ points: station.maxPoints, tries: 1 });
            }}
          >
            ✅ قَرَأْتُ وَفَهِمْتُ — أَتْمِمْ المَحَطَّةَ
          </button>
        </div>
      )}
    </div>
  );
}

function McqStationView({
  station,
  sound,
  onComplete,
}: {
  station: Extract<Station, { type: "mcq" }>;
  sound: LessonSoundController;
  onComplete: (res: { points: number; tries: number }) => void;
}) {
  const [qIndex, setQIndex] = useState(0);
  const [order, setOrder] = useState<number[]>(() =>
    shuffle(station.questions[0].options.map((_, i) => i))
  );
  const [wrongPicks, setWrongPicks] = useState<number[]>([]);
  const [answered, setAnswered] = useState(false);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [totalExtraWrong, setTotalExtraWrong] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackMsg>(null);
  const [finished, setFinished] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const currentQ = station.questions[qIndex];
  const perQPoints = station.maxPoints / station.questions.length;
  const isLast = qIndex === station.questions.length - 1;
  const slotKey = ttsSlotKey(station.key);

  return (
    <div className="space-y-5">
      {station.intro && qIndex === 0 && (
        <div className="rounded-3xl border-2 border-ramadan-gold/50 bg-ramadan-sand p-5">
          <p className="text-xl font-bold leading-loose text-ramadan-deep">
            {station.intro}
          </p>
          {sound.canListen(slotKey) && (
            <button
              type="button"
              className="btn-ghost mt-3 px-4 py-2 text-sm"
              onClick={() => sound.speak(station.intro ?? "", slotKey)}
            >
              🔊 اسْتَمِعْ
            </button>
          )}
        </div>
      )}

      {station.showPassage && (
        <details className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4">
          <summary className="cursor-pointer select-none font-black text-ramadan-deep">
            📖 اضْغَطْ هُنَا لِقِرَاءَةِ نَصِّ «بَرْنَامَجِ خِدْمَةِ ضُيُوفِ الرَّحْمَنِ» كَامِلًا (ص ٣٨)
          </summary>
          <div className="mt-3 space-y-2.5 border-t border-emerald-200 pt-3 text-base font-bold leading-loose text-slate-700">
            {VISION_2030_PARAGRAPHS.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        </details>
      )}

      <div className="flex items-center justify-between">
        <span className="chip">
          ❓ السُّؤَالُ {qIndex + 1} مِنْ {station.questions.length}
        </span>
        <span className="chip">🏅 {perQPoints} نِقَاط</span>
      </div>

      <h3 className="text-2xl font-black leading-relaxed text-ramadan-deep sm:text-3xl">
        {currentQ.prompt}
      </h3>

      <div
        key={shakeKey}
        className={`grid gap-3 sm:grid-cols-2 ${
          feedback?.kind === "bad" ? "animate-shake" : ""
        }`}
      >
        {order.map((optIdx, pos) => {
          const text = currentQ.options[optIdx];
          const isWrong = wrongPicks.includes(optIdx);
          const isRight = answered && optIdx === currentQ.answer;
          const btnCls = isRight
            ? "border-emerald-500 bg-emerald-50 text-emerald-900 scale-[1.02]"
            : isWrong
              ? "border-rose-300 bg-rose-50 text-rose-700 line-through opacity-70 cursor-not-allowed"
              : "border-emerald-100 bg-white text-slate-800 hover:border-ramadan-green hover:bg-ramadan-mint hover:-translate-y-0.5";

          return (
            <button
              key={`${qIndex}-${optIdx}`}
              type="button"
              disabled={answered || isWrong}
              onClick={() => {
                if (answered || finished || wrongPicks.includes(optIdx)) return;
                if (optIdx === currentQ.answer) {
                  const pts =
                    earnedPoints + calcPoints(perQPoints, wrongPicks.length + 1);
                  setEarnedPoints(pts);
                  setAnswered(true);
                  setFeedback({
                    kind: "ok",
                    text: `${randomPraise()} ${currentQ.explain}`,
                  });
                  sound.playCorrect();
                  if (isLast) {
                    setFinished(true);
                    onComplete({
                      points: Math.round(pts),
                      tries: totalExtraWrong + wrongPicks.length + 1,
                    });
                  }
                } else {
                  setWrongPicks((prev) => [...prev, optIdx]);
                  setFeedback({ kind: "bad", text: randomRetry() });
                  setShakeKey((k) => k + 1);
                  sound.playWrong();
                }
              }}
              className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-4 text-right text-xl font-extrabold transition focus:outline-none ${btnCls}`}
            >
              <span
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg ${
                  isRight
                    ? "bg-emerald-500 text-white"
                    : isWrong
                      ? "bg-rose-200 text-rose-700"
                      : "bg-ramadan-mint text-ramadan-deep"
                }`}
              >
                {isRight ? "✓" : isWrong ? "✗" : OPTION_LETTERS[pos]}
              </span>
              <span>{text}</span>
            </button>
          );
        })}
      </div>

      <FeedbackBanner feedback={feedback} />

      {answered && !isLast && (
        <div className="flex justify-center">
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              const nextIdx = qIndex + 1;
              setTotalExtraWrong((prev) => prev + wrongPicks.length);
              setQIndex(nextIdx);
              setOrder(
                shuffle(station.questions[nextIdx].options.map((_, i) => i))
              );
              setWrongPicks([]);
              setAnswered(false);
              setFeedback(null);
              sound.playClick();
            }}
          >
            السُّؤَالُ التَّالِي ⬅
          </button>
        </div>
      )}
    </div>
  );
}

function OrderStationView({
  station,
  sound,
  onComplete,
}: {
  station: Extract<Station, { type: "order" }>;
  sound: LessonSoundController;
  onComplete: (res: { points: number; tries: number }) => void;
}) {
  const count = station.chunks.length;
  const [pool, setPool] = useState<number[]>(() => {
    const indices = Array.from({ length: count }, (_, i) => i);
    if (count < 2) return indices;
    let mixed = shuffle(indices);
    let guard = 0;
    while (mixed.every((v, i) => v === i) && guard < 10) {
      mixed = shuffle(indices);
      guard++;
    }
    return mixed;
  });
  const [slots, setSlots] = useState<Array<number | null>>(() =>
    Array(count).fill(null)
  );
  const [locked, setLocked] = useState<boolean[]>(() => Array(count).fill(false));
  const [tries, setTries] = useState(0);
  const [done, setDone] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackMsg>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const fontCls =
    station.font === "amiri"
      ? "quran-text text-2xl sm:text-3xl"
      : "text-xl sm:text-2xl";
  const allFilled = slots.every((s) => s !== null);

  return (
    <div className="space-y-5">
      <p className="text-xl font-black text-ramadan-deep sm:text-2xl">
        {station.prompt}
      </p>

      <div
        key={shakeKey}
        className={`rounded-3xl border-2 border-dashed border-ramadan-gold/70 bg-ramadan-sand p-4 ${
          feedback?.kind === "bad" ? "animate-shake" : ""
        }`}
      >
        <div className="flex flex-wrap items-stretch justify-center gap-3">
          {slots.map((chunkIdx, pos) => {
            const isLocked = locked[pos];
            return (
              <button
                key={pos}
                type="button"
                disabled={chunkIdx === null || isLocked}
                onClick={() => {
                  if (done || locked[pos]) return;
                  const val = slots[pos];
                  if (val === null) return;
                  const nextSlots = [...slots];
                  nextSlots[pos] = null;
                  setSlots(nextSlots);
                  setPool((prev) => [...prev, val]);
                  sound.playClick();
                }}
                title={
                  chunkIdx === null || isLocked ? undefined : "اضغط لإرجاع البطاقة"
                }
                className={`relative min-h-16 min-w-36 flex-1 rounded-2xl border-2 px-4 py-3 font-extrabold transition ${fontCls} ${
                  chunkIdx === null
                    ? "border-dashed border-slate-300 bg-white/60 text-slate-300"
                    : isLocked
                      ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                      : "cursor-pointer border-ramadan-green bg-white text-ramadan-deep hover:border-rose-300 hover:bg-rose-50"
                }`}
              >
                <span className="absolute -top-3 right-3 rounded-full bg-ramadan-gold px-2 text-xs font-black text-white">
                  {pos + 1}
                </span>
                {chunkIdx === null ? "……" : station.chunks[chunkIdx]}
              </button>
            );
          })}
        </div>

        {station.source && done && (
          <p className="mt-3 text-center text-sm font-bold text-slate-500">
            [{station.source}]
          </p>
        )}
      </div>

      {!done && (
        <div className="flex flex-wrap justify-center gap-3">
          {pool.map((chunkIdx) => (
            <button
              key={chunkIdx}
              type="button"
              onClick={() => {
                if (done) return;
                const emptySlot = slots.indexOf(null);
                if (emptySlot === -1) return;
                const nextSlots = [...slots];
                nextSlots[emptySlot] = chunkIdx;
                setSlots(nextSlots);
                setPool((prev) => prev.filter((x) => x !== chunkIdx));
                setFeedback(null);
                sound.playClick();
              }}
              className={`cursor-pointer rounded-2xl border-2 border-emerald-200 bg-white px-4 py-3 font-extrabold text-slate-800 shadow-xs transition hover:-translate-y-1 hover:border-ramadan-green hover:bg-ramadan-mint ${fontCls}`}
            >
              {station.chunks[chunkIdx]}
            </button>
          ))}
        </div>
      )}

      <FeedbackBanner feedback={feedback} />

      {!done && (
        <div className="flex justify-center">
          <button
            type="button"
            className="btn-primary"
            disabled={!allFilled}
            onClick={() => {
              if (done || !allFilled) return;
              const nextTries = tries + 1;
              setTries(nextTries);
              if (slots.every((v, idx) => v === idx)) {
                setLocked(Array(count).fill(true));
                setDone(true);
                setFeedback({
                  kind: "ok",
                  text: `${randomPraise()} ${station.success}`,
                });
                sound.playCorrect();
                onComplete({
                  points: calcPoints(station.maxPoints, nextTries),
                  tries: nextTries,
                });
              } else {
                const misplaced = slots.filter(
                  (v, idx): v is number => v !== null && v !== idx
                );
                setSlots(slots.map((v, idx) => (v === idx ? v : null)));
                setLocked(slots.map((v, idx) => v === idx));
                setPool((prev) => shuffle([...prev, ...misplaced]));
                setFeedback({
                  kind: "bad",
                  text: `${randomRetry()} البِطَاقَاتُ الخَضْرَاءُ فِي مَكَانِهَا الصَّحِيحِ، أَعِدْ تَرْتِيبَ البَاقِي.`,
                });
                setShakeKey((k) => k + 1);
                sound.playWrong();
              }
            }}
          >
            ✔ تَحَقَّقْ مِنَ التَّرْتِيبِ
          </button>
        </div>
      )}
    </div>
  );
}

function FillStationView({
  station,
  sound,
  onComplete,
}: {
  station: Extract<Station, { type: "fill" }>;
  sound: LessonSoundController;
  onComplete: (res: { points: number; tries: number }) => void;
}) {
  const blanks = useMemo(() => {
    const list: Array<{ id: string; answer: string }> = [];
    station.lines.forEach((line, lIdx) => {
      line.forEach((token, tIdx) => {
        if (typeof token !== "string") {
          list.push({ id: `${lIdx}-${tIdx}`, answer: token.blank });
        }
      });
    });
    return list;
  }, [station]);

  const [shuffledBank] = useState<string[]>(() => shuffle(station.bank));
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [locked, setLocked] = useState<Record<string, boolean>>({});
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [tries, setTries] = useState(0);
  const [done, setDone] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackMsg>(null);

  const usedWords = Object.values(placed);
  const availableWords = shuffledBank.filter((w) => !usedWords.includes(w));
  const allFilled = blanks.every((b) => Boolean(placed[b.id]));
  const activeBlankId =
    blanks.find((b) => !locked[b.id] && !placed[b.id])?.id ?? null;

  const fontCls =
    station.font === "amiri"
      ? "quran-text text-2xl sm:text-3xl"
      : "text-xl sm:text-2xl";

  function assignWord(blankId: string, word: string) {
    if (done || locked[blankId] || !word) return;
    setPlaced((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        if (next[k] === word && !locked[k]) delete next[k];
      }
      next[blankId] = word;
      return next;
    });
    setWrongIds([]);
    setFeedback(null);
    sound.playClick();
  }

  return (
    <div className="space-y-5">
      <p className="text-xl font-black text-ramadan-deep sm:text-2xl">
        {station.prompt}
      </p>

      {!done && (
        <div className="rounded-3xl border-2 border-ramadan-gold/60 bg-ramadan-sand p-4">
          <p className="mb-3 text-sm font-black text-ramadan-gold-dark">
            🧺 الكَلِمَاتُ — اضْغَطْ عَلَى الكَلِمَةِ (أَوِ اسْحَبْهَا) لِتَنْزِلَ فِي الفَرَاغِ المَضِيءِ:
          </p>
          <div className="flex min-h-14 flex-wrap justify-center gap-3">
            {availableWords.length === 0 && (
              <span className="text-sm font-bold text-slate-400">
                تَمَّتْ تَعْبِئَةُ الفَرَاغَاتِ — اضْغَطْ تَحَقَّقْ مِنَ الإِجَابَةِ
              </span>
            )}
            {availableWords.map((word) => (
              <button
                key={word}
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", word);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onClick={() => {
                  if (done) return;
                  if (!activeBlankId) {
                    setFeedback({
                      kind: "info",
                      text: "💡 الفَرَاغَاتُ مُمْتَلِئَةٌ — اضْغَطْ عَلَى أَيِّ فَرَاغٍ لِإِرْجَاعِ كَلِمَتِهِ ثُمَّ اخْتَرِ الكَلِمَةَ الجَدِيدَةَ.",
                    });
                    return;
                  }
                  assignWord(activeBlankId, word);
                }}
                className={`cursor-pointer rounded-2xl border-2 border-emerald-200 bg-white px-4 py-2 font-extrabold text-ramadan-deep shadow-xs transition hover:-translate-y-1 hover:border-ramadan-green hover:bg-ramadan-mint active:scale-95 ${fontCls}`}
              >
                {word}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4 rounded-3xl border-2 border-emerald-100 bg-white p-5">
        {station.lines.map((line, lIdx) => (
          <p
            key={lIdx}
            className={`font-bold leading-[2.6] text-slate-800 ${fontCls}`}
          >
            {line.map((token, tIdx) => {
              if (typeof token === "string") {
                return <span key={tIdx}>{token}</span>;
              }
              const id = `${lIdx}-${tIdx}`;
              const val = placed[id];
              const isLocked = Boolean(locked[id]);
              const isWrong = wrongIds.includes(id);
              const isActive = id === activeBlankId && !done;

              return (
                <button
                  key={tIdx}
                  type="button"
                  disabled={isLocked}
                  onDragOver={(e) => {
                    if (!isLocked && !done) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const w = e.dataTransfer.getData("text/plain");
                    if (w) assignWord(id, w);
                  }}
                  onClick={() => {
                    if (done || locked[id]) return;
                    if (placed[id]) {
                      setPlaced((prev) => {
                        const next = { ...prev };
                        delete next[id];
                        return next;
                      });
                      sound.playClick();
                    } else {
                      setFeedback({
                        kind: "info",
                        text: "💡 اضْغَطْ عَلَى الكَلِمَةِ المُنَاسِبَةِ فِي الأَعْلَى لِتَنْزِلَ فِي هَذَا الفَرَاغِ.",
                      });
                    }
                  }}
                  title={val && !isLocked ? "اضغط لإرجاع الكلمة" : undefined}
                  className={`mx-1 inline-flex min-w-28 items-center justify-center rounded-xl border-2 px-3 py-1 align-middle font-extrabold transition ${
                    isLocked
                      ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                      : isWrong
                        ? "animate-shake border-rose-400 bg-rose-50 text-rose-500"
                        : val
                          ? "cursor-pointer border-ramadan-green bg-ramadan-mint text-ramadan-deep hover:border-rose-300 hover:bg-rose-50"
                          : isActive
                            ? "animate-pulse-soft border-dashed border-ramadan-gold bg-amber-50 text-amber-500"
                            : "border-dashed border-slate-300 bg-slate-50 text-slate-300"
                  }`}
                >
                  {val ?? (isActive ? "👈 هُنَا" : "………")}
                </button>
              );
            })}
          </p>
        ))}
      </div>

      <FeedbackBanner feedback={feedback} />

      {!done && (
        <div className="flex justify-center">
          <button
            type="button"
            className="btn-primary"
            disabled={!allFilled}
            onClick={() => {
              if (done || !allFilled) return;
              const nextTries = tries + 1;
              setTries(nextTries);
              const bad = blanks
                .filter((b) => placed[b.id] !== b.answer)
                .map((b) => b.id);
              if (bad.length === 0) {
                const allLock: Record<string, boolean> = {};
                blanks.forEach((b) => {
                  allLock[b.id] = true;
                });
                setLocked(allLock);
                setDone(true);
                setFeedback({
                  kind: "ok",
                  text: `${randomPraise()} ${station.success}`,
                });
                sound.playCorrect();
                onComplete({
                  points: calcPoints(station.maxPoints, nextTries),
                  tries: nextTries,
                });
              } else {
                const nextLocked = { ...locked };
                blanks.forEach((b) => {
                  if (placed[b.id] === b.answer) nextLocked[b.id] = true;
                });
                setLocked(nextLocked);
                setPlaced((prev) => {
                  const next = { ...prev };
                  bad.forEach((id) => delete next[id]);
                  return next;
                });
                setWrongIds(bad);
                setFeedback({
                  kind: "bad",
                  text: `${randomRetry()} ${
                    bad.length === 1 ? "كَلِمَةٌ وَاحِدَةٌ" : `${bad.length} كَلِمَاتٍ`
                  } فِي غَيْرِ مَكَانِهَا، أُعِيدَتْ إِلَى الأَعْلَى — جَرِّبْ مَرَّةً أُخْرَى.`,
                });
                sound.playWrong();
              }
            }}
          >
            ✔ تَحَقَّقْ مِنَ الإِجَابَةِ
          </button>
        </div>
      )}
    </div>
  );
}

function TrueFalseStationView({
  station,
  sound,
  onComplete,
}: {
  station: Extract<Station, { type: "truefalse" }>;
  sound: LessonSoundController;
  onComplete: (res: { points: number; tries: number }) => void;
}) {
  const total = station.statements.length;
  const perItemPts = station.maxPoints / total;
  const [order] = useState<number[]>(() =>
    shuffle(station.statements.map((_, idx) => idx))
  );
  const [picks, setPicks] = useState<Record<number, boolean>>({});
  const [locked, setLocked] = useState<Record<number, boolean>>({});
  const [itemTries, setItemTries] = useState<Record<number, number>>({});
  const [wrongIdx, setWrongIdx] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<FeedbackMsg>(null);
  const [done, setDone] = useState(false);
  const [submitCount, setSubmitCount] = useState(0);

  const allChosen = station.statements.every(
    (_, idx) => locked[idx] || picks[idx] !== undefined
  );

  return (
    <div className="space-y-5">
      <p className="text-xl font-black text-ramadan-deep sm:text-2xl">
        {station.prompt}
      </p>

      <ul className="space-y-3">
        {order.map((sIdx, pos) => {
          const item = station.statements[sIdx];
          const isLocked = Boolean(locked[sIdx]);
          const isBad = wrongIdx.includes(sIdx);
          const val = picks[sIdx];

          return (
            <li
              key={sIdx}
              className={`rounded-2xl border-2 p-4 transition ${
                isLocked
                  ? "border-emerald-400 bg-emerald-50"
                  : isBad
                    ? "animate-shake border-rose-300 bg-rose-50"
                    : "border-emerald-100 bg-white"
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xl font-extrabold leading-relaxed text-slate-800">
                  <span className="ml-2 inline-grid h-8 w-8 place-items-center rounded-full bg-ramadan-mint text-sm text-ramadan-deep">
                    {pos + 1}
                  </span>
                  {item.text}
                </p>

                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => {
                      if (done || locked[sIdx]) return;
                      setPicks((prev) => ({ ...prev, [sIdx]: true }));
                      setWrongIdx((prev) => prev.filter((x) => x !== sIdx));
                      sound.playClick();
                    }}
                    className={`cursor-pointer rounded-xl border-2 px-4 py-2 text-lg font-black transition disabled:opacity-80 ${
                      val === true
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50"
                    }`}
                  >
                    ✅ صَحّ
                  </button>
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => {
                      if (done || locked[sIdx]) return;
                      setPicks((prev) => ({ ...prev, [sIdx]: false }));
                      setWrongIdx((prev) => prev.filter((x) => x !== sIdx));
                      sound.playClick();
                    }}
                    className={`cursor-pointer rounded-xl border-2 px-4 py-2 text-lg font-black transition disabled:opacity-80 ${
                      val === false
                        ? "border-rose-500 bg-rose-500 text-white"
                        : "border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                    }`}
                  >
                    ❌ خَطَأ
                  </button>
                </div>
              </div>

              {isLocked && (
                <p className="mt-2 text-sm font-bold text-emerald-800">
                  💡 {item.explain}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <FeedbackBanner feedback={feedback} />

      {!done && (
        <div className="flex justify-center">
          <button
            type="button"
            className="btn-primary"
            disabled={!allChosen}
            onClick={() => {
              if (done || !allChosen) return;
              const nextLocked = { ...locked };
              const nextTries = { ...itemTries };
              const nextPicks = { ...picks };
              const badList: number[] = [];

              station.statements.forEach((st, idx) => {
                if (!nextLocked[idx]) {
                  nextTries[idx] = (nextTries[idx] ?? 0) + 1;
                  if (picks[idx] === st.answer) {
                    nextLocked[idx] = true;
                  } else {
                    badList.push(idx);
                    delete nextPicks[idx];
                  }
                }
              });

              setLocked(nextLocked);
              setItemTries(nextTries);
              setPicks(nextPicks);
              setWrongIdx(badList);
              const nextSubmits = submitCount + 1;
              setSubmitCount(nextSubmits);

              if (badList.length === 0) {
                const earned = station.statements.reduce(
                  (acc, _, idx) => acc + calcPoints(perItemPts, nextTries[idx] ?? 1),
                  0
                );
                setDone(true);
                setFeedback({
                  kind: "ok",
                  text: `${randomPraise()} أَجَبْتَ عَنْ جَمِيعِ العِبَارَاتِ بِشَكْلٍ صَحِيحٍ.`,
                });
                sound.playCorrect();
                onComplete({
                  points: Math.round(earned),
                  tries: nextSubmits,
                });
              } else {
                setFeedback({
                  kind: "bad",
                  text: `${randomRetry()} ${
                    badList.length === 1 ? "عِبَارَةٌ وَاحِدَةٌ" : `${badList.length} عِبَارَاتٍ`
                  } تَحْتَاجُ إِلَى مُرَاجَعَةٍ.`,
                });
                sound.playWrong();
              }
            }}
          >
            ✔ تَحَقَّقْ مِنَ الإِجَابَاتِ
          </button>
        </div>
      )}
    </div>
  );
}

export function StationCard({
  station,
  index,
  total,
  sound,
  existingRecord,
  onComplete,
  onNext,
  onPrev,
}: {
  station: Station;
  index: number;
  total: number;
  sound: LessonSoundController;
  existingRecord?: StationCompletion;
  onComplete: (res: StationCompletion) => void;
  onNext: () => void;
  onPrev?: () => void;
}) {
  const [completed, setCompleted] = useState<StationCompletion | null>(
    existingRecord ?? null
  );
  const startTimeRef = useRef(Date.now());
  const firedRef = useRef(Boolean(existingRecord));

  function handleDone(res: { points: number; tries: number }) {
    if (firedRef.current) return;
    firedRef.current = true;
    const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    const full: StationCompletion = { ...res, timeSec: elapsed };
    setCompleted(full);
    onComplete(full);
  }

  const isLast = index === total - 1;

  let content: React.ReactNode = null;
  switch (station.type) {
    case "learn":
      content = (
        <LearnStationView
          station={station}
          sound={sound}
          onComplete={handleDone}
        />
      );
      break;
    case "mcq":
      content = (
        <McqStationView
          station={station}
          sound={sound}
          onComplete={handleDone}
        />
      );
      break;
    case "order":
      content = (
        <OrderStationView
          station={station}
          sound={sound}
          onComplete={handleDone}
        />
      );
      break;
    case "fill":
      content = (
        <FillStationView
          station={station}
          sound={sound}
          onComplete={handleDone}
        />
      );
      break;
    case "truefalse":
      content = (
        <TrueFalseStationView
          station={station}
          sound={sound}
          onComplete={handleDone}
        />
      );
      break;
  }

  return (
    <section className="card animate-pop overflow-hidden" aria-live="polite">
      <div className="flex items-center gap-4 border-b border-emerald-100 bg-gradient-to-l from-ramadan-mint to-white px-5 py-4">
        <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white text-4xl shadow-xs">
          {station.icon}
        </div>
        <div className="flex-1">
          <p className="text-sm font-black text-ramadan-green">
            المَحَطَّةُ {index + 1} مِنْ {total}
          </p>
          <h2 className="text-2xl font-black text-ramadan-deep sm:text-3xl">
            {station.title}
          </h2>
          <p className="text-sm font-bold text-slate-500">{station.subtitle}</p>
        </div>
        <span className="chip hidden sm:inline-flex">
          🏅 {station.maxPoints} نِقَاط
        </span>
      </div>

      <div className="p-5 sm:p-7">{content}</div>

      {(completed || onPrev) && (
        <div className="flex flex-col items-center gap-3 border-t border-emerald-100 bg-emerald-50/70 px-5 py-4 sm:flex-row sm:justify-between">
          <div className="flex items-center gap-2">
            {onPrev && index > 0 && (
              <button
                type="button"
                onClick={onPrev}
                className="btn-ghost px-4 py-2 text-sm"
              >
                ➡ السَّابِقَةُ
              </button>
            )}
            {completed && (
              <span className="font-black text-ramadan-deep">
                🌟 حَصَلْتَ فِي هَذِهِ المَحَطَّةِ عَلَى {completed.points} مِنْ{" "}
                {station.maxPoints} نُقْطَةً
              </span>
            )}
          </div>

          {completed && (
            <button type="button" className="btn-primary" onClick={onNext}>
              {isLast
                ? "🏆 إِنْهَاءُ الرِّحْلَةِ وَإِصْدَارُ الشَّهَادَةِ"
                : "المَحَطَّةُ التَّالِيَةُ ⬅"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
