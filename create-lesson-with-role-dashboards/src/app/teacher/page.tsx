"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { DatabaseStatusBadge } from "@/components/HajjVisuals";
import { formatDateTime, formatDuration } from "@/lib/format";
import {
  LESSON_NUMBER,
  LESSON_TITLE_PLAIN,
  TEACHING_STRATEGIES,
  TOTAL_STATIONS,
  calcStars,
  getGradeLabel,
} from "@/lib/lesson";
import type {
  AttemptView,
  TeacherOverviewData,
} from "@/lib/overview-data";
import {
  DEFAULT_SETTINGS,
  SOUND_SLOTS,
  normalizeSettings,
  soundAssetUrl,
  type GlobalSettings,
  type SoundMeta,
  type SoundSlot,
} from "@/lib/settings";
import {
  UnauthorizedError,
  clearTeacherToken,
  getTeacherToken,
  setTeacherToken,
  teacherFetch,
} from "@/lib/teacher-client";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} ب`;
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} ك.ب`;
  return `${(bytes / 1048576).toFixed(1)} م.ب`;
}

function TeacherLoginView({ onSuccess }: { onSuccess: (token: string) => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/teacher/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };
      if (res.ok && data.ok && data.token) {
        onSuccess(data.token);
      } else {
        setError(data.error ?? "كلمة المرور غير صحيحة");
      }
    } catch {
      setError("تعذر الاتصال بالخادم، حاول مرة أخرى");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <section className="card w-full max-w-md animate-pop p-8">
        <div className="text-center">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-ramadan-green to-ramadan-deep text-4xl text-white shadow-lg">
            👨‍🏫
          </div>
          <h1 className="mt-4 text-3xl font-black text-ramadan-deep">
            لوحة دخول المعلم
          </h1>
          <p className="mt-1 font-bold text-slate-500">
            الدرس {LESSON_NUMBER}: {LESSON_TITLE_PLAIN} • متابعة الطلاب والإعدادات
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="teacher-password"
              className="mb-1 block font-black text-ramadan-deep"
            >
              🔑 كلمة المرور
            </label>
            <input
              id="teacher-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="••••"
              required
              autoFocus
              className="w-full rounded-2xl border-2 border-emerald-200 px-4 py-3 text-lg font-bold outline-none transition focus:border-ramadan-green focus:ring-4 focus:ring-emerald-100"
            />
            <p className="mt-1.5 text-xs font-bold text-slate-400">
              💡 رمز الدخول الافتراضي: <code className="font-black text-ramadan-deep">1234</code> (يمكن تغييره من إعدادات المعلم)
            </p>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-4 py-2 font-bold text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn-primary w-full"
            disabled={busy}
          >
            {busy ? "⏳ جارٍ التحقق..." : "دخول إلى لوحة المتابعة"}
          </button>
        </form>

        <p className="mt-6 text-center">
          <Link
            href="/"
            className="font-bold text-ramadan-green underline-offset-4 hover:underline"
          >
            ↩ العودة إلى صفحة الطالب
          </Link>
        </p>
      </section>
    </main>
  );
}

function TeacherSettingsPanel({
  initialSettings,
  onSaved,
}: {
  initialSettings: GlobalSettings;
  onSaved: () => void;
}) {
  const [cfg, setCfg] = useState<GlobalSettings>(initialSettings);
  const [classroomsText, setClassroomsText] = useState(
    initialSettings.school.classrooms.join("، ")
  );
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    setCfg(initialSettings);
    setClassroomsText(initialSettings.school.classrooms.join("، "));
  }, [initialSettings]);

  function updateSound(patch: Partial<GlobalSettings["sound"]>) {
    setCfg((prev) => ({ ...prev, sound: { ...prev.sound, ...patch } }));
    setStatusMsg("");
  }

  function updateSchool(patch: Partial<GlobalSettings["school"]>) {
    setCfg((prev) => ({ ...prev, school: { ...prev.school, ...patch } }));
    setStatusMsg("");
  }

  async function saveSettings() {
    setBusy(true);
    setStatusMsg("");
    try {
      const parsedClassrooms = classroomsText
        .split(/[،,\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        ...cfg,
        school: {
          ...cfg.school,
          classrooms:
            parsedClassrooms.length > 0
              ? parsedClassrooms
              : cfg.school.classrooms,
        },
        ...(newPassword.trim().length >= 3
          ? { newTeacherPassword: newPassword.trim() }
          : {}),
      };

      const res = await teacherFetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        settings?: GlobalSettings;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "فشل الحفظ");
      }
      if (json.settings) {
        const norm = normalizeSettings(json.settings);
        setCfg(norm);
        setClassroomsText(norm.school.classrooms.join("، "));
      }
      setNewPassword("");
      setStatusMsg(
        "✅ تم حفظ الإعدادات بنجاح وستُطبَّق مباشرةً على أجهزة الطلاب والشهادات."
      );
      onSaved();
    } catch (err) {
      setStatusMsg(
        `⚠️ ${err instanceof Error ? err.message : "تعذر حفظ الإعدادات"}`
      );
    } finally {
      setBusy(false);
    }
  }

  function testAudio() {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (Ctx) {
        const ctx = new Ctx();
        [523.25, 659.25, 783.99].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.value = freq;
          const t = ctx.currentTime + 0.12 * idx;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.exponentialRampToValueAtTime(
            Math.max(0.0005, 0.16 * cfg.sound.volume),
            t + 0.02
          );
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.3);
        });
      }
      if (cfg.sound.tts && "speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance("حج بيت الله الحرام");
        u.lang = "ar-SA";
        u.rate = cfg.sound.rate;
        u.volume = cfg.sound.volume;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      }
    } catch {
      // ignore
    }
  }

  return (
    <details className="card overflow-hidden">
      <summary className="cursor-pointer select-none px-5 py-4 text-xl font-black text-ramadan-deep hover:bg-ramadan-mint/40">
        ⚙️ إعدادات الصوت والمسابقة وبيانات المدرسة والشهادات
        <span className="mr-2 text-sm font-bold text-slate-500">
          (تُطبَّق على جميع أجهزة الطلاب)
        </span>
      </summary>

      <div className="space-y-5 border-t border-emerald-100 p-5">
        {/* Sound Toggles */}
        <div className="grid gap-3 md:grid-cols-2">
          {[
            {
              label: "🔔 المؤثرات الصوتية",
              hint: "أصوات الإجابة الصحيحة والخاطئة وإتمام المحطات",
              value: cfg.sound.effects,
              onChange: (v: boolean) => updateSound({ effects: v }),
            },
            {
              label: "🗣️ القراءة الصوتية (زر استمع)",
              hint: "قراءة الآية والحديث والنصوص بصوت الجهاز أو تلاوة المعلم",
              value: cfg.sound.tts,
              onChange: (v: boolean) => updateSound({ tts: v }),
            },
          ].map((sw) => (
            <div
              key={sw.label}
              className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white px-4 py-3"
            >
              <div>
                <p className="font-black text-ramadan-deep">{sw.label}</p>
                <p className="text-xs font-bold text-slate-500">{sw.hint}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={sw.value}
                onClick={() => sw.onChange(!sw.value)}
                className={`relative h-8 w-14 shrink-0 cursor-pointer rounded-full transition ${
                  sw.value ? "bg-ramadan-green" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${
                    sw.value ? "right-1" : "right-7"
                  }`}
                />
              </button>
            </div>
          ))}
        </div>

        {/* Sliders */}
        <div className="grid gap-4 md:grid-cols-3">
          <label className="rounded-2xl border border-emerald-100 bg-white px-4 py-3">
            <span className="flex items-center justify-between font-black text-ramadan-deep">
              <span>🔊 مستوى الصوت</span>
              <span className="text-sm text-slate-500">
                {Math.round(cfg.sound.volume * 100)}%
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(cfg.sound.volume * 100)}
              onChange={(e) =>
                updateSound({ volume: Number(e.target.value) / 100 })
              }
              className="mt-2 w-full accent-emerald-600"
            />
          </label>

          <label className="rounded-2xl border border-emerald-100 bg-white px-4 py-3">
            <span className="flex items-center justify-between font-black text-ramadan-deep">
              <span>🐢 سرعة القراءة 🐇</span>
              <span className="text-sm text-slate-500">
                {cfg.sound.rate.toFixed(2)}×
              </span>
            </span>
            <input
              type="range"
              min={60}
              max={130}
              value={Math.round(cfg.sound.rate * 100)}
              onChange={(e) =>
                updateSound({ rate: Number(e.target.value) / 100 })
              }
              className="mt-2 w-full accent-emerald-600"
            />
          </label>

          <label className="rounded-2xl border border-emerald-100 bg-white px-4 py-3">
            <span className="flex items-center justify-between font-black text-ramadan-deep">
              <span>⏱️ زمن سؤال المسابقة</span>
              <span className="text-sm text-slate-500">
                {cfg.competition.seconds} ث
              </span>
            </span>
            <input
              type="range"
              min={10}
              max={60}
              step={5}
              value={cfg.competition.seconds}
              onChange={(e) => {
                const s = Number(e.target.value);
                setCfg((prev) => ({ ...prev, competition: { seconds: s } }));
                setStatusMsg("");
              }}
              className="mt-2 w-full accent-emerald-600"
            />
          </label>
        </div>

        {/* School & Certificate Customization */}
        <div className="rounded-2xl border border-emerald-100 bg-ramadan-mint/30 p-4">
          <p className="mb-3 font-black text-ramadan-deep">
            🕌 بيانات المدرسة والشهادات والفصول والرمز السري
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-xs font-black text-slate-700">
              اسم المدرسة
              <input
                value={cfg.school.schoolName}
                onChange={(e) => updateSchool({ schoolName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-ramadan-green"
              />
            </label>
            <label className="block text-xs font-black text-slate-700">
              الصف الدراسي
              <input
                value={cfg.school.gradeName}
                onChange={(e) => updateSchool({ gradeName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-ramadan-green"
              />
            </label>
            <label className="block text-xs font-black text-slate-700">
              المادة الدراسية
              <input
                value={cfg.school.subjectName}
                onChange={(e) => updateSchool({ subjectName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-ramadan-green"
              />
            </label>
            <label className="block text-xs font-black text-slate-700">
              اسم المعلم/ـة (يظهر في الشهادة)
              <input
                value={cfg.school.teacherName}
                onChange={(e) => updateSchool({ teacherName: e.target.value })}
                placeholder="اختياري"
                className="mt-1 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-ramadan-green"
              />
            </label>
            <label className="block text-xs font-black text-slate-700">
              اسم مدير/ـة المدرسة (يظهر في الشهادة)
              <input
                value={cfg.school.principalName}
                onChange={(e) => updateSchool({ principalName: e.target.value })}
                placeholder="اختياري"
                className="mt-1 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-ramadan-green"
              />
            </label>
            <label className="block text-xs font-black text-slate-700">
              الشعب / الفصول (مفصولة بفاصلة)
              <input
                value={classroomsText}
                onChange={(e) => setClassroomsText(e.target.value)}
                placeholder="شعبة أ، شعبة ب"
                className="mt-1 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-ramadan-green"
              />
            </label>
          </div>

          <div className="mt-3 max-w-sm">
            <label className="block text-xs font-black text-slate-700">
              🔑 تغيير كلمة مرور المعلم (اتركه فارغًا للإبقاء على الحالية)
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="كلمة مرور جديدة (3 خانات فأكثر)"
                className="mt-1 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-ramadan-green"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn-primary px-5 py-2 text-base"
            disabled={busy}
            onClick={() => void saveSettings()}
          >
            {busy ? "⏳ جارٍ الحفظ..." : "💾 حفظ جميع الإعدادات"}
          </button>
          <button
            type="button"
            className="btn-ghost px-4 py-2 text-sm"
            onClick={testAudio}
          >
            ▶️ تجربة الصوت
          </button>
          {statusMsg && (
            <span className="text-sm font-bold text-ramadan-deep">
              {statusMsg}
            </span>
          )}
        </div>
      </div>
    </details>
  );
}

function CustomSoundsPanel() {
  const [sounds, setSounds] = useState<Record<string, SoundMeta>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [recordingKey, setRecordingKey] = useState<string | null>(null);
  const [recordSecs, setRecordSecs] = useState(0);
  const [msg, setMsg] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch("/api/sounds", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { sounds?: SoundMeta[] }) => {
        const map: Record<string, SoundMeta> = {};
        for (const s of d.sounds ?? []) map[s.key] = s;
        setSounds(map);
      })
      .catch(() => {});
  }, []);

  async function uploadBlob(slot: SoundSlot, blob: Blob, filename: string) {
    setBusyKey(slot.key);
    setMsg("");
    try {
      const fd = new FormData();
      fd.append("file", blob, filename);
      fd.append("filename", filename);
      const res = await teacherFetch(
        `/api/sounds/${encodeURIComponent(slot.key)}`,
        {
          method: "PUT",
          body: fd,
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        sound?: SoundMeta;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.sound) {
        throw new Error(data.error || "تعذر رفع الصوت");
      }
      setSounds((prev) => ({ ...prev, [slot.key]: data.sound! }));
      setMsg(`✅ تم حفظ «${slot.label}» بنجاح`);
    } catch (err) {
      setMsg(`⚠️ ${err instanceof Error ? err.message : "تعذر رفع الصوت"}`);
    } finally {
      setBusyKey(null);
    }
  }

  async function startRecording(slot: SoundSlot) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) window.clearInterval(timerRef.current);
        setRecordingKey(null);
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        if (blob.size > 0) {
          void uploadBlob(slot, blob, `تسجيل-${slot.key}.webm`);
        }
      };
      recorderRef.current = rec;
      setRecordingKey(slot.key);
      setRecordSecs(0);
      rec.start();
      timerRef.current = window.setInterval(() => {
        setRecordSecs((s) => s + 1);
      }, 1000);
    } catch {
      setMsg("⚠️ تعذر الوصول إلى الميكروفون في هذا المتصفح");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
  }

  async function deleteSound(slot: SoundSlot) {
    setBusyKey(slot.key);
    setMsg("");
    try {
      const res = await teacherFetch(
        `/api/sounds/${encodeURIComponent(slot.key)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setSounds((prev) => {
          const next = { ...prev };
          delete next[slot.key];
          return next;
        });
        setMsg(`🗑️ أُعيد «${slot.label}» إلى الصوت الافتراضي`);
      }
    } catch {
      setMsg("⚠️ تعذر حذف الصوت");
    } finally {
      setBusyKey(null);
    }
  }

  const groups = [
    {
      id: "narration" as const,
      title: "🗣️ القراءات والتلاوات المسجلة",
      hint: "تُشغَّل عند ضغط الطالب زر «استمع» بدل القراءة الآلية",
    },
    {
      id: "effects" as const,
      title: "🔔 المؤثرات الصوتية التشجيعية",
      hint: "تُشغَّل بدل النغمات الافتراضية",
    },
  ];

  return (
    <details className="card overflow-hidden">
      <summary className="cursor-pointer select-none px-5 py-4 text-xl font-black text-ramadan-deep hover:bg-ramadan-mint/40">
        🎙️ تخصيص الأصوات وتلاوات المعلم
        <span className="mr-2 text-sm font-bold text-slate-500">
          (رفع ملف صوتي أو تسجيل مباشر من الميكروفون)
        </span>
      </summary>

      <div className="space-y-4 border-t border-emerald-100 p-5">
        {msg && <p className="text-sm font-bold text-ramadan-deep">{msg}</p>}

        {groups.map((grp) => (
          <div key={grp.id}>
            <h3 className="text-lg font-black text-ramadan-deep">{grp.title}</h3>
            <p className="mb-2 text-xs font-bold text-slate-500">{grp.hint}</p>

            <div className="grid gap-2.5 lg:grid-cols-2">
              {SOUND_SLOTS.filter((s) => s.group === grp.id).map((slot) => {
                const meta = sounds[slot.key];
                const isBusy = busyKey === slot.key;
                const isRec = recordingKey === slot.key;

                return (
                  <div
                    key={slot.key}
                    className={`rounded-2xl border p-3 ${
                      meta
                        ? "border-emerald-300 bg-emerald-50/50"
                        : "border-emerald-100 bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-black text-slate-800">{slot.label}</p>
                        <p className="text-xs font-bold text-slate-500">
                          {slot.hint}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-black ${
                          meta
                            ? "bg-emerald-200 text-emerald-900"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {meta ? "مخصص ✅" : "افتراضي"}
                      </span>
                    </div>

                    {meta && (
                      <p
                        className="mt-1 truncate text-xs font-bold text-emerald-800"
                        title={meta.filename}
                      >
                        📁 {meta.filename} • {formatBytes(meta.size)}
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap gap-2">
                      {meta && (
                        <button
                          type="button"
                          className="btn-ghost px-3 py-1.5 text-xs"
                          onClick={() => {
                            try {
                              audioPreviewRef.current?.pause();
                              const a = new Audio(soundAssetUrl(meta));
                              audioPreviewRef.current = a;
                              a.play().catch(() => {});
                            } catch {
                              // ignore
                            }
                          }}
                        >
                          ▶️ تشغيل
                        </button>
                      )}

                      <label
                        className={`btn-ghost cursor-pointer px-3 py-1.5 text-xs ${
                          isBusy || recordingKey
                            ? "pointer-events-none opacity-50"
                            : ""
                        }`}
                      >
                        📤 {meta ? "استبدال بملف" : "رفع ملف"}
                        <input
                          type="file"
                          accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void uploadBlob(slot, f, f.name);
                            e.target.value = "";
                          }}
                        />
                      </label>

                      {isRec ? (
                        <button
                          type="button"
                          onClick={stopRecording}
                          className="animate-pulse cursor-pointer rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-black text-white"
                        >
                          ⏹ إيقاف وحفظ ({recordSecs} ث)
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy || Boolean(recordingKey)}
                          onClick={() => void startRecording(slot)}
                          className="btn-ghost px-3 py-1.5 text-xs"
                        >
                          🎙️ تسجيل
                        </button>
                      )}

                      {meta && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void deleteSound(slot)}
                          className="cursor-pointer rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-black text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        >
                          🗑️ حذف
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}

function TeachingStrategiesPanel() {
  return (
    <details className="card overflow-hidden">
      <summary className="cursor-pointer select-none px-5 py-4 text-xl font-black text-ramadan-deep hover:bg-ramadan-mint/40">
        📚 استراتيجيات التدريس المقترحة وحلول الكتاب (ص ٣٧–٣٩)
        <span className="mr-2 text-sm font-bold text-slate-500">
          ({TEACHING_STRATEGIES.length} استراتيجيات مرتبطة بالمحطات)
        </span>
      </summary>

      <div className="border-t border-emerald-100 p-5">
        <div className="grid gap-3 md:grid-cols-2">
          {TEACHING_STRATEGIES.map((st) => (
            <div
              key={st.name}
              className="rounded-2xl border border-emerald-100 bg-white p-4"
            >
              <p className="flex items-center gap-2 text-lg font-black text-ramadan-deep">
                <span className="text-2xl">{st.icon}</span> {st.name}
              </p>
              <p className="mt-1 text-sm font-bold text-slate-600">{st.desc}</p>
              <p className="mt-2 text-xs font-bold text-ramadan-green">
                📍 {st.stations}
              </p>
              <p className="mt-1 text-xs font-bold text-slate-500">
                🛠️ {st.how}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex justify-center">
          <Link
            href="/teacher/plan"
            className="btn-primary px-5 py-2.5 text-base"
          >
            🖨️ خطة الدرس الكاملة + نموذج الحلول (قابلة للطباعة)
          </Link>
        </div>
      </div>
    </details>
  );
}

function AddStudentsDrawer({
  classrooms,
  defaultClassroom,
  onAdded,
}: {
  classrooms: string[];
  defaultClassroom: string;
  onAdded: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [classroom, setClassroom] = useState(
    defaultClassroom || classrooms[0] || "شعبة أ"
  );
  const [namesText, setNamesText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!namesText.trim()) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await teacherFetch("/api/teacher/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names: namesText, classroom }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        added?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "تعذر الإضافة");
      }
      setNamesText("");
      setMsg(`✅ تمت إضافة ${data.added ?? 0} طالب إلى ${classroom}`);
      onAdded();
    } catch (err) {
      setMsg(`⚠️ ${err instanceof Error ? err.message : "تعذر الإضافة"}`);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="cursor-pointer rounded-xl border-2 border-emerald-300 bg-ramadan-mint px-3.5 py-1.5 text-sm font-black text-ramadan-deep hover:bg-emerald-200"
      >
        ➕ إضافة طلاب للفصل
      </button>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="w-full animate-pop space-y-3 rounded-2xl border-2 border-ramadan-green bg-ramadan-mint/30 p-4"
    >
      <div className="flex items-center justify-between">
        <p className="font-black text-ramadan-deep">
          ➕ إضافة طلاب مسبقًا لقائمة الفصل (ليختاروا أسماءهم بضغطة واحدة عند الدخول)
        </p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-sm font-black text-slate-500 hover:text-slate-800"
        >
          ✕ إغلاق
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {classrooms.map((cls) => (
          <button
            key={cls}
            type="button"
            onClick={() => setClassroom(cls)}
            className={`cursor-pointer rounded-xl border-2 px-3 py-1 text-sm font-black ${
              classroom === cls
                ? "border-ramadan-green bg-ramadan-green text-white"
                : "border-emerald-200 bg-white text-ramadan-deep"
            }`}
          >
            {cls}
          </button>
        ))}
      </div>

      <textarea
        rows={3}
        value={namesText}
        onChange={(e) => setNamesText(e.target.value)}
        placeholder="اكتب اسم طالب في كل سطر (أو افصل بينها بفاصلة)، مثال:&#10;أحمد محمد&#10;خالد عبدالرحمن&#10;سلمان فهد"
        className="w-full rounded-xl border-2 border-emerald-200 bg-white p-3 text-sm font-bold outline-none focus:border-ramadan-green"
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || !namesText.trim()}
          className="btn-primary px-5 py-2 text-sm"
        >
          {busy ? "⏳ جارٍ الإضافة..." : "💾 حفظ القائمة"}
        </button>
        {msg && <span className="text-sm font-bold text-ramadan-deep">{msg}</span>}
      </div>
    </form>
  );
}

function EditStudentInline({
  studentId,
  name,
  classroom,
  classrooms,
  onSaved,
}: {
  studentId: number;
  name: string;
  classroom: string;
  classrooms: string[];
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name, classroom });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = draft.name.trim().replace(/\s+/g, " ");
    if (cleaned.length < 2) {
      setErr("اكتب اسمًا صحيحًا");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const res = await teacherFetch(`/api/teacher/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: cleaned, classroom: draft.classroom }),
      });
      if (!res.ok) throw new Error("تعذر الحفظ");
      setEditing(false);
      onSaved();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "تعذر الحفظ");
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft({ name, classroom });
          setEditing(true);
        }}
        className="cursor-pointer rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-black text-ramadan-deep transition hover:bg-ramadan-mint"
      >
        ✏️ تعديل
      </button>
    );
  }

  return (
    <form
      onSubmit={(e) => void save(e)}
      className="w-60 animate-pop space-y-2 rounded-2xl border-2 border-ramadan-green bg-white p-3 shadow-lg"
    >
      <input
        value={draft.name}
        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        maxLength={60}
        className="w-full rounded-xl border-2 border-emerald-200 px-2.5 py-1 text-sm font-bold outline-none focus:border-ramadan-green"
      />
      <div className="flex flex-wrap gap-1">
        {classrooms.map((cls) => (
          <button
            key={cls}
            type="button"
            onClick={() => setDraft({ ...draft, classroom: cls })}
            className={`cursor-pointer rounded-lg border px-2 py-0.5 text-xs font-black ${
              draft.classroom === cls
                ? "border-ramadan-green bg-ramadan-green text-white"
                : "border-emerald-200 text-ramadan-deep"
            }`}
          >
            {cls}
          </button>
        ))}
      </div>
      {err && <p className="text-xs font-bold text-rose-600">{err}</p>}
      <div className="flex gap-1.5">
        <button
          type="submit"
          disabled={busy}
          className="flex-1 cursor-pointer rounded-xl bg-ramadan-green py-1 text-xs font-black text-white"
        >
          {busy ? "..." : "💾 حفظ"}
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="cursor-pointer rounded-xl border border-slate-200 px-2.5 py-1 text-xs font-black text-slate-600"
        >
          إلغاء
        </button>
      </div>
    </form>
  );
}

function AttemptDetailCard({
  attempt,
  index,
}: {
  attempt: AttemptView;
  index: number;
}) {
  const byIdx = new Map(attempt.results.map((r) => [r.stationIndex, r]));

  return (
    <div className="rounded-2xl border border-emerald-100 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-black text-ramadan-deep">
          المحاولة {index + 1}{" "}
          <span className="text-xs font-bold text-slate-400">#{attempt.id}</span>
        </p>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
          <span>🕒 {formatDateTime(attempt.startedAt)}</span>
          <span>⏱️ {formatDuration(attempt.durationSec)}</span>
          <span
            className={`rounded-full px-2 py-0.5 font-black ${
              attempt.completedAt
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {attempt.completedAt ? "مكتملة" : "قيد التنفيذ"}
          </span>
          <span className="rounded-full bg-ramadan-mint px-2 py-0.5 font-black text-ramadan-deep">
            {attempt.score}/{attempt.maxScore} ({attempt.percent}%)
          </span>
          <Link
            href={`/teacher/report/${attempt.id}`}
            className="rounded-xl bg-ramadan-green px-3 py-1 font-black text-white hover:bg-ramadan-deep"
          >
            📄 تقرير وشهادة PDF
          </Link>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: TOTAL_STATIONS }, (_, idx) => {
          const res = byIdx.get(idx);
          return (
            <div
              key={idx}
              title={
                res ? `${res.stationTitle} — ${res.tries} محاولة` : "لم تُنجز"
              }
              className={`rounded-xl border px-2 py-1.5 text-center text-xs font-black ${
                !res
                  ? "border-slate-200 bg-slate-50 text-slate-400"
                  : res.correct
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              <div className="text-base">{res?.icon ?? "⬜"}</div>
              <div>
                {idx + 1}. {res ? `${res.points}/${res.maxPoints}` : "—"}
              </div>
              {res && (
                <div className="text-[10px] font-bold opacity-80">
                  {res.tries === 1 ? "من أول مرة" : `${res.tries} محاولات`}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TeacherDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const classroom = searchParams.get("classroom") ?? "";

  const [status, setStatus] = useState<"init" | "login" | "loading" | "ready" | "error">(
    "init"
  );
  const [data, setData] = useState<TeacherOverviewData | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [compModalOpen, setCompModalOpen] = useState(false);
  const [launchingComp, setLaunchingComp] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!getTeacherToken()) {
      setStatus("login");
      return;
    }
    setStatus((prev) => (prev === "ready" ? "ready" : "loading"));
    try {
      const res = await teacherFetch(
        `/api/teacher/overview?classroom=${encodeURIComponent(classroom)}`
      );
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: TeacherOverviewData;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "تعذر تحميل بيانات الطلاب");
      }
      setData(json.data);
      setErrorMsg("");
      setStatus("ready");
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        clearTeacherToken();
        setData(null);
        setStatus("login");
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : "خطأ غير معروف");
      setStatus("error");
    }
  }, [classroom]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function handleLogout() {
    try {
      await fetch("/api/teacher/logout", { method: "POST" });
    } catch {
      // ignore
    }
    clearTeacherToken();
    setData(null);
    setStatus("login");
  }

  async function handleStartLiveCompetition(opts: {
    classrooms: string[];
    count: number;
    seconds: number;
  }) {
    setLaunchingComp(true);
    try {
      const res = await teacherFetch("/api/competitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(opts),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.code) {
        throw new Error(json.error || "تعذر إنشاء المسابقة");
      }
      setCompModalOpen(false);
      router.push(`/board/${json.code}`);
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "تعذر إنشاء المسابقة المباشرة"
      );
      setLaunchingComp(false);
    }
  }

  async function handleExportCsv() {
    setExportingCsv(true);
    try {
      const res = await teacherFetch(
        `/api/teacher/export?classroom=${encodeURIComponent(classroom)}`
      );
      if (!res.ok) throw new Error("فشل التصدير");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `تقرير-حج-بيت-الله-الحرام${classroom ? `-${classroom}` : ""}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      window.alert("تعذر تصدير ملف Excel، حاول مرة أخرى.");
    } finally {
      setExportingCsv(false);
    }
  }

  async function handleDeleteStudent(studentId: number, stuName: string) {
    if (
      !window.confirm(
        `هل تريد حذف الطالب «${stuName}» وجميع محاولاته؟ لا يمكن التراجع عن هذا الإجراء.`
      )
    ) {
      return;
    }
    try {
      await teacherFetch(`/api/teacher/students/${studentId}`, {
        method: "DELETE",
      });
      void loadOverview();
    } catch {
      window.alert("تعذر الحذف");
    }
  }

  if (status === "login") {
    return (
      <TeacherLoginView
        onSuccess={(token) => {
          setTeacherToken(token);
          void loadOverview();
        }}
      />
    );
  }

  if (status === "init" || (status === "loading" && !data)) {
    return (
      <main className="grid min-h-screen place-items-center px-4">
        <div className="card flex items-center gap-4 px-8 py-6">
          <span className="animate-float text-4xl">🕋</span>
          <p className="text-lg font-black text-ramadan-deep">
            جارٍ تحميل لوحة المعلم...
          </p>
        </div>
      </main>
    );
  }

  if (status === "error" || !data) {
    return (
      <main className="grid min-h-screen place-items-center px-4">
        <section className="card max-w-lg p-8 text-center">
          <div className="text-5xl">⚠️</div>
          <h1 className="mt-3 text-2xl font-black text-ramadan-deep">
            تعذر تحميل البيانات
          </h1>
          {errorMsg && (
            <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
              {errorMsg}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              className="btn-primary"
              onClick={() => void loadOverview()}
            >
              🔄 إعادة المحاولة
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => void handleLogout()}
            >
              🚪 تسجيل الخروج
            </button>
          </div>
        </section>
      </main>
    );
  }

  const school = data.settings?.school ?? DEFAULT_SETTINGS.school;
  const querySuffix = data.classroom
    ? `?classroom=${encodeURIComponent(data.classroom)}`
    : "";
  const filteredStudents = searchQuery.trim()
    ? data.students.filter((s) =>
        s.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : data.students;

  return (
    <div className="min-h-screen">
      {/* Top Teacher Header */}
      <header className="pattern-bg text-white shadow-lg">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5">
          <div>
            <h1 className="text-2xl font-black sm:text-3xl">
              👨‍🏫 لوحة المعلم — متابعة الطلاب والخيارات
            </h1>
            <p className="mt-1 text-sm font-bold text-emerald-100">
              {school.schoolName} • {school.gradeName} • الدرس {LESSON_NUMBER}:{" "}
              {LESSON_TITLE_PLAIN}
            </p>
            <div className="mt-2">
              <DatabaseStatusBadge light />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="rounded-xl border-2 border-white/40 px-4 py-2 font-black hover:bg-white/10"
            >
              🏠 صفحة الطالب
            </Link>
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="cursor-pointer rounded-xl border-2 border-white/40 px-4 py-2 font-black hover:bg-white/10"
            >
              🔄 تحديث
            </button>
            <Link
              href="/teacher/quiz"
              className="rounded-xl bg-rose-500 px-4 py-2 font-black text-white shadow hover:bg-rose-600"
            >
              👥 مسابقة المجموعتين (السبورة)
            </Link>
            <button
              type="button"
              disabled={launchingComp}
              onClick={() => setCompModalOpen(true)}
              className="cursor-pointer rounded-xl bg-orange-500 px-4 py-2 font-black text-white shadow hover:bg-orange-600 disabled:opacity-60"
            >
              {launchingComp ? "⏳ تجهيز..." : "📱 مسابقة بالأجهزة"}
            </button>
            <Link
              href={`/teacher/report${querySuffix}`}
              className="rounded-xl bg-ramadan-gold px-4 py-2 font-black text-ramadan-deep hover:bg-amber-400"
            >
              🖨️ تقرير الشعبة PDF
            </Link>
            <Link
              href={`/teacher/report/all${querySuffix}`}
              className="rounded-xl bg-ramadan-gold px-4 py-2 font-black text-ramadan-deep hover:bg-amber-400"
            >
              🖨️ تقارير جميع الطلاب
            </Link>
            <Link
              href="/teacher/plan"
              className="rounded-xl bg-white px-4 py-2 font-black text-ramadan-deep hover:bg-emerald-50"
            >
              📚 خطة الدرس والحلول
            </Link>
            <button
              type="button"
              disabled={exportingCsv}
              onClick={() => void handleExportCsv()}
              className="cursor-pointer rounded-xl bg-white px-4 py-2 font-black text-ramadan-deep hover:bg-emerald-50 disabled:opacity-60"
            >
              {exportingCsv ? "⏳..." : "⬇️ تصدير Excel (CSV)"}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="cursor-pointer rounded-xl border-2 border-white/40 px-4 py-2 font-black text-white hover:bg-white/10"
            >
              🚪 خروج
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        {/* Classroom Filter + Roster Add */}
        <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-black text-ramadan-deep">🏫 الشعبة:</span>
            <Link
              href="/teacher"
              className={`rounded-xl border-2 px-3 py-1.5 text-sm font-black ${
                !data.classroom
                  ? "border-ramadan-green bg-ramadan-green text-white"
                  : "border-emerald-200 bg-white text-ramadan-deep hover:bg-ramadan-mint"
              }`}
            >
              الكل
            </Link>
            {data.classrooms.map((cls) => (
              <Link
                key={cls}
                href={`/teacher?classroom=${encodeURIComponent(cls)}`}
                className={`rounded-xl border-2 px-3 py-1.5 text-sm font-black ${
                  data.classroom === cls
                    ? "border-ramadan-green bg-ramadan-green text-white"
                    : "border-emerald-200 bg-white text-ramadan-deep hover:bg-ramadan-mint"
                }`}
              >
                {cls}
              </Link>
            ))}
          </div>

          <AddStudentsDrawer
            classrooms={data.classrooms}
            defaultClassroom={data.classroom || data.classrooms[0]}
            onAdded={() => void loadOverview()}
          />
        </section>

        {/* Expandable Teacher Control Panels */}
        <TeacherSettingsPanel
          initialSettings={data.settings}
          onSaved={() => void loadOverview()}
        />
        <CustomSoundsPanel />
        <TeachingStrategiesPanel />

        {/* 6 KPI Summary Cards */}
        <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { icon: "🧒", label: "الطلاب", value: data.totals.students },
            { icon: "🎯", label: "المحاولات", value: data.totals.attempts },
            { icon: "✅", label: "رحلات مكتملة", value: data.totals.completed },
            { icon: "⏳", label: "قيد التنفيذ", value: data.totals.inProgress },
            {
              icon: "📊",
              label: "متوسط النسبة",
              value: `${data.totals.avgPercent}%`,
            },
            {
              icon: "🏆",
              label: "شهادات صادرة",
              value: data.totals.certificates,
            },
          ].map((kpi) => (
            <div key={kpi.label} className="card p-4 text-center">
              <div className="text-2xl">{kpi.icon}</div>
              <p className="text-2xl font-black text-ramadan-deep">
                {kpi.value}
              </p>
              <p className="text-xs font-bold text-slate-500">{kpi.label}</p>
            </div>
          ))}
        </section>

        {/* Station Performance Analytics */}
        <section className="card p-5">
          <h2 className="text-xl font-black text-ramadan-deep">
            📍 تحليل أداء المحطات الاثنتي عشرة
          </h2>
          <p className="mb-4 text-sm font-bold text-slate-500">
            يساعدك على تشخيص المحطات التي يحتاج فيها الطلاب إلى مزيدٍ من التوضيح (نسبة النقاط والإجابة من أول محاولة).
          </p>

          <div className="grid gap-3 lg:grid-cols-2">
            {data.stationStats.map((st) => (
              <div
                key={st.key}
                className="rounded-2xl border border-emerald-100 bg-white p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 font-black text-slate-700">
                    <span className="text-xl">{st.icon}</span>
                    <span>
                      {st.index + 1}. {st.title}
                    </span>
                  </p>
                  <span className="text-sm font-black text-ramadan-deep">
                    {st.answered ? `${st.avgPercent}%` : "—"}
                  </span>
                </div>

                <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      st.avgPercent >= 80
                        ? "bg-emerald-500"
                        : st.avgPercent >= 50
                          ? "bg-amber-400"
                          : "bg-rose-400"
                    }`}
                    style={{ width: `${st.answered ? st.avgPercent : 0}%` }}
                  />
                </div>

                <p className="mt-1 text-xs font-bold text-slate-500">
                  أنجزها {st.answered} • من أول محاولة {st.firstTryCorrect}
                  {st.answered
                    ? ` (${Math.round((st.firstTryCorrect / st.answered) * 100)}%)`
                    : ""}{" "}
                  • متوسط المحاولات {st.answered ? st.avgTries : "—"}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Students Table */}
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 px-5 py-4">
            <div>
              <h2 className="text-xl font-black text-ramadan-deep">
                🧒 سجل الطلاب ({filteredStudents.length})
              </h2>
              <p className="text-xs font-bold text-slate-500">
                اضغط «▾ التفاصيل» لعرض نتائج كل محطة • «📄 تقرير وشهادة PDF» لطباعة التقرير الفردي والشهادة
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="🔍 بحث باسم الطالب..."
                className="rounded-xl border-2 border-emerald-200 px-3 py-1.5 text-sm font-bold outline-none focus:border-ramadan-green"
              />
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="p-10 text-center">
              <div className="text-5xl">🕋</div>
              <p className="mt-3 text-lg font-black text-slate-600">
                لا يوجد طلاب مطابقون حاليًا
              </p>
              <p className="text-sm font-bold text-slate-400">
                عندما يبدأ الطلاب رحلة درس «حج بيت الله الحرام» ستظهر نتائجهم هنا تلقائيًا.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-right text-sm">
                <thead className="bg-ramadan-mint text-xs font-black text-ramadan-deep">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">الاسم</th>
                    <th className="px-4 py-3">الفصل</th>
                    <th className="px-4 py-3">المحاولات</th>
                    <th className="px-4 py-3">أفضل نتيجة</th>
                    <th className="px-4 py-3">التقدير</th>
                    <th className="px-4 py-3">الحالة</th>
                    <th className="px-4 py-3">آخر نشاط</th>
                    <th className="px-4 py-3">إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((stu, idx) => {
                    const best = stu.best;
                    const targetAttempt = best ?? stu.latest;
                    const stateBadge =
                      stu.attempts.length === 0
                        ? {
                            label: "لم يبدأ",
                            cls: "bg-slate-100 text-slate-600",
                          }
                        : stu.completedCount > 0
                          ? {
                              label: "أكمل الرحلة ✅",
                              cls: "bg-emerald-100 text-emerald-800",
                            }
                          : {
                              label: `قيد التنفيذ ⏳ (${stu.latest?.stationsDone ?? 0}/${TOTAL_STATIONS})`,
                              cls: "bg-amber-100 text-amber-800",
                            };

                    return (
                      <tr
                        key={stu.id}
                        className="border-t border-emerald-50 align-top odd:bg-white even:bg-emerald-50/30"
                      >
                        <td className="px-4 py-3 font-bold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-black text-slate-800">{stu.name}</p>
                          <details className="mt-1">
                            <summary className="cursor-pointer select-none text-xs font-black text-ramadan-green hover:underline">
                              ▾ التفاصيل ({stu.attempts.length})
                            </summary>
                            <div className="mt-2 w-[min(78vw,880px)] space-y-2">
                              {stu.attempts.length === 0 && (
                                <p className="text-xs font-bold text-slate-400">
                                  لا توجد محاولات بعد.
                                </p>
                              )}
                              {stu.attempts.map((att, aIdx) => (
                                <AttemptDetailCard
                                  key={att.id}
                                  attempt={att}
                                  index={stu.attempts.length - aIdx - 1}
                                />
                              ))}
                            </div>
                          </details>
                        </td>
                        <td className="px-4 py-3 font-bold">
                          {stu.classroom || "—"}
                        </td>
                        <td className="px-4 py-3 font-bold">
                          {stu.attempts.length}
                        </td>
                        <td className="px-4 py-3 font-black text-ramadan-deep">
                          {best ? (
                            <>
                              {best.score}/{best.maxScore}{" "}
                              <span className="text-xs text-slate-500">
                                ({best.percent}%)
                              </span>
                              <div className="text-amber-500">
                                {"⭐".repeat(calcStars(best.score, best.maxScore))}
                              </div>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3 font-bold">
                          {best && best.completedAt
                            ? getGradeLabel(best.percent)
                            : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-black ${stateBadge.cls}`}
                          >
                            {stateBadge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs font-bold text-slate-500">
                          {formatDateTime(stu.lastActivity)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {targetAttempt && (
                              <Link
                                href={`/teacher/report/${targetAttempt.id}`}
                                className="rounded-xl bg-ramadan-green px-3 py-1.5 text-xs font-black text-white hover:bg-ramadan-deep"
                              >
                                📄 تقرير PDF
                              </Link>
                            )}
                            <EditStudentInline
                              studentId={stu.id}
                              name={stu.name}
                              classroom={stu.classroom}
                              classrooms={data.classrooms}
                              onSaved={() => void loadOverview()}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                void handleDeleteStudent(stu.id, stu.name)
                              }
                              className="cursor-pointer rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-black text-rose-600 transition hover:bg-rose-50"
                            >
                              🗑️ حذف
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {compModalOpen && (
        <DeviceCompetitionSetupModal
          availableClassrooms={data.classrooms}
          currentFilter={data.classroom}
          defaultSeconds={data.settings.competition.seconds}
          busy={launchingComp}
          onClose={() => {
            if (!launchingComp) setCompModalOpen(false);
          }}
          onConfirm={(opts) => void handleStartLiveCompetition(opts)}
        />
      )}
    </div>
  );
}

function DeviceCompetitionSetupModal({
  availableClassrooms,
  currentFilter,
  defaultSeconds,
  busy,
  onClose,
  onConfirm,
}: {
  availableClassrooms: string[];
  currentFilter: string;
  defaultSeconds: number;
  busy: boolean;
  onClose: () => void;
  onConfirm: (opts: {
    classrooms: string[];
    count: number;
    seconds: number;
  }) => void;
}) {
  const baseList =
    availableClassrooms.length > 0 ? availableClassrooms : ["شعبة أ"];

  const [mode, setMode] = useState<"single" | "multi">(() =>
    currentFilter || baseList.length === 1 ? "single" : "single"
  );
  const [singleChoice, setSingleChoice] = useState<string>(
    () => currentFilter || baseList[0]
  );
  const [customSingle, setCustomSingle] = useState("");
  const [multiChoices, setMultiChoices] = useState<string[]>(() => [...baseList]);
  const [count, setCount] = useState(10);
  const [seconds, setSeconds] = useState(defaultSeconds || 20);
  const [err, setErr] = useState("");

  function toggleMulti(cls: string) {
    setErr("");
    setMultiChoices((prev) =>
      prev.includes(cls) ? prev.filter((x) => x !== cls) : [...prev, cls]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "single") {
      const target = (customSingle.trim() || singleChoice.trim()).slice(0, 40);
      if (!target) {
        setErr("اختر الشعبة المشاركة في المسابقة");
        return;
      }
      onConfirm({ classrooms: [target], count, seconds });
    } else {
      if (multiChoices.length < 2) {
        setErr(
          "اختر شعبتين على الأقل للمنافسة بين الشُّعب، أو اختر تبويب «شعبة واحدة»"
        );
        return;
      }
      onConfirm({ classrooms: multiChoices, count, seconds });
    }
  }

  const effectiveSingle = customSingle.trim() || singleChoice;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <section
        className="card max-h-[92vh] w-full max-w-xl animate-pop overflow-y-auto p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-emerald-100 pb-4">
          <div>
            <span className="inline-block rounded-full bg-orange-100 px-3 py-0.5 text-xs font-black text-orange-800">
              📱 مسابقة مباشرة بالأجهزة
            </span>
            <h2 className="mt-1 text-2xl font-black text-ramadan-deep">
              تحديد الشُّعب المشاركة وإعداد المسابقة
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="btn-ghost px-3 py-1.5 text-xs"
          >
            ✕ إغلاق
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Mode Switch: Single Classroom vs Multiple Classrooms */}
          <div>
            <p className="mb-2 text-sm font-black text-ramadan-deep">
              ١. نوع المشاركة في المسابقة:
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setMode("single");
                  setErr("");
                }}
                className={`cursor-pointer rounded-2xl border-2 p-3.5 text-right transition ${
                  mode === "single"
                    ? "border-ramadan-green bg-ramadan-mint text-ramadan-deep shadow-sm"
                    : "border-emerald-100 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <p className="text-base font-black">🎯 طلاب شعبة واحدة</p>
                <p className="mt-0.5 text-xs font-bold text-slate-500">
                  مسابقة داخل فصل واحد فقط (يتنافس طلاب الشعبة فيما بينهم)
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("multi");
                  if (multiChoices.length < 2 && baseList.length >= 2) {
                    setMultiChoices([...baseList]);
                  }
                  setErr("");
                }}
                className={`cursor-pointer rounded-2xl border-2 p-3.5 text-right transition ${
                  mode === "multi"
                    ? "border-ramadan-green bg-ramadan-mint text-ramadan-deep shadow-sm"
                    : "border-emerald-100 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <p className="text-base font-black">🏫 منافسة بين عدة شُعب</p>
                <p className="mt-0.5 text-xs font-bold text-slate-500">
                  تحدٍّ بين شعبتين أو أكثر مع مقارنة مجموع نقاط كل شعبة
                </p>
              </button>
            </div>
          </div>

          {/* Classroom Picker */}
          {mode === "single" ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
              <p className="text-sm font-black text-ramadan-deep">
                ٢. اختر الشعبة المخصصة لها المسابقة:
              </p>
              <div className="flex flex-wrap gap-2">
                {baseList.map((cls, idx) => {
                  const selected = !customSingle.trim() && singleChoice === cls;
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => {
                        setSingleChoice(cls);
                        setCustomSingle("");
                        setErr("");
                      }}
                      className={`cursor-pointer rounded-xl border-2 px-4 py-2.5 text-base font-black transition ${
                        selected
                          ? "border-ramadan-green bg-ramadan-green text-white shadow"
                          : "border-emerald-200 bg-white text-ramadan-deep hover:bg-ramadan-mint"
                      }`}
                    >
                      {idx === 0 ? "🅰️" : idx === 1 ? "🅱️" : "🏫"} {cls}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500">
                  أو اكتب اسم شعبة أخرى (اختياري):
                  <input
                    value={customSingle}
                    onChange={(e) => setCustomSingle(e.target.value)}
                    maxLength={40}
                    placeholder="مثال: ثالث / ٣"
                    className="mt-1 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 outline-none focus:border-ramadan-green"
                  />
                </label>
              </div>

              <p className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-emerald-800">
                ✅ ستكون المسابقة خاصة بطلاب{" "}
                <span className="font-black">«{effectiveSingle}»</span> فقط، وعند
                دخول الطالب بالرمز تُعتمد شعبته تلقائيًا دون الحاجة لاختيارها.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-black text-ramadan-deep">
                  ٢. حدّد الشُّعب المتنافسة ({multiChoices.length} مختارة):
                </p>
                <button
                  type="button"
                  onClick={() => setMultiChoices([...baseList])}
                  className="cursor-pointer text-xs font-black text-ramadan-green hover:underline"
                >
                  تحديد جميع الشعب
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {baseList.map((cls) => {
                  const checked = multiChoices.includes(cls);
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => toggleMulti(cls)}
                      className={`cursor-pointer rounded-xl border-2 px-4 py-2.5 text-base font-black transition ${
                        checked
                          ? "border-ramadan-green bg-ramadan-green text-white shadow"
                          : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300"
                      }`}
                    >
                      {checked ? "☑️" : "⬜"} {cls}
                    </button>
                  );
                })}
              </div>

              {baseList.length < 2 && (
                <p className="rounded-xl bg-amber-100 px-3 py-2 text-xs font-bold text-amber-900">
                  💡 لديك شعبة واحدة مضافة حاليًا. يمكنك إضافة شعب أخرى من «إعدادات المدرسة والفصول» أو اختيار «طلاب شعبة واحدة».
                </p>
              )}

              {multiChoices.length >= 2 && (
                <p className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-amber-900">
                  🏆 ستجري المنافسة بين: {multiChoices.join(" × ")}
                </p>
              )}
            </div>
          )}

          {/* Questions Count & Timer */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="rounded-2xl border border-emerald-100 bg-white px-4 py-3">
              <span className="block text-sm font-black text-ramadan-deep">
                ❓ عدد أسئلة المسابقة
              </span>
              <select
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="mt-2 w-full rounded-xl border-2 border-emerald-200 px-3 py-2 font-bold outline-none focus:border-ramadan-green"
              >
                {[6, 8, 10, 12, 14, 16].map((n) => (
                  <option key={n} value={n}>
                    {n} أسئلة
                  </option>
                ))}
              </select>
            </label>

            <label className="rounded-2xl border border-emerald-100 bg-white px-4 py-3">
              <span className="flex items-center justify-between text-sm font-black text-ramadan-deep">
                <span>⏱️ زمن كل سؤال</span>
                <span className="text-xs text-slate-500">{seconds} ثانية</span>
              </span>
              <input
                type="range"
                min={10}
                max={60}
                step={5}
                value={seconds}
                onChange={(e) => setSeconds(Number(e.target.value))}
                className="mt-3 w-full accent-emerald-600"
              />
            </label>
          </div>

          {err && (
            <p className="rounded-xl bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700">
              {err}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="btn-ghost"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="btn-primary px-6 py-3 text-base"
            >
              {busy
                ? "⏳ جارٍ إنشاء المسابقة..."
                : "🚀 إنشاء الرمز وفتح شاشة السبورة"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function TeacherPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center px-4">
          <div className="card flex items-center gap-4 px-8 py-6">
            <span className="animate-float text-4xl">🕋</span>
            <p className="text-lg font-black text-ramadan-deep">
              جارٍ التحميل...
            </p>
          </div>
        </main>
      }
    >
      <TeacherDashboardContent />
    </Suspense>
  );
}
