"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CertificateCard } from "@/components/HajjVisuals";
import { formatDateTime, formatDuration } from "@/lib/format";
import {
  LESSON_TITLE_VOCALIZED,
  STATIONS,
  getGradeLabel,
} from "@/lib/lesson";
import type { AttemptView } from "@/lib/overview-data";
import type { GlobalSettings } from "@/lib/settings";
import {
  UnauthorizedError,
  getTeacherToken,
  teacherFetch,
} from "@/lib/teacher-client";

export default function SingleStudentReportPage() {
  const params = useParams<{ id: string }>();
  const attemptId = params.id ?? "";

  const [report, setReport] = useState<{
    student: { id: number; name: string; classroom: string };
    attempt: AttemptView;
    settings: GlobalSettings;
  } | null>(null);
  const [mode, setMode] = useState<"report" | "certificate">("report");
  const [unauthorized, setUnauthorized] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!getTeacherToken()) {
      setUnauthorized(true);
      return;
    }
    teacherFetch(
      `/api/teacher/overview?attemptId=${encodeURIComponent(attemptId)}`
    )
      .then(async (res) => {
        if (res.status === 404) {
          setNotFound(true);
          return null;
        }
        return res.json();
      })
      .then((d) => {
        if (d?.ok && d.report) setReport(d.report);
      })
      .catch((err) => {
        if (err instanceof UnauthorizedError) setUnauthorized(true);
      });
  }, [attemptId]);

  if (unauthorized) {
    return (
      <main className="grid min-h-screen place-items-center px-4">
        <section className="card max-w-md p-8 text-center">
          <div className="text-5xl">🔒</div>
          <h1 className="mt-3 text-2xl font-black text-ramadan-deep">
            يلزم تسجيل دخول المعلم
          </h1>
          <Link href="/teacher" className="btn-primary mt-5">
            👨‍🏫 الذهاب إلى لوحة المعلم
          </Link>
        </section>
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="grid min-h-screen place-items-center px-4">
        <section className="card max-w-md p-8 text-center">
          <div className="text-5xl">🔎</div>
          <h1 className="mt-3 text-2xl font-black text-ramadan-deep">
            هذه المحاولة غير موجودة
          </h1>
          <Link href="/teacher" className="btn-primary mt-5">
            ↩ لوحة المعلم
          </Link>
        </section>
      </main>
    );
  }

  if (!report) {
    return (
      <main className="grid min-h-screen place-items-center">
        <p className="text-lg font-black text-ramadan-deep">
          ⏳ جارٍ تحميل تقرير الطالب...
        </p>
      </main>
    );
  }

  const { student, attempt, settings } = report;
  const school = settings.school;
  const byStation = new Map(attempt.results.map((r) => [r.stationIndex, r]));

  return (
    <div className="min-h-screen bg-ramadan-cream px-4 py-6">
      <div className="no-print mx-auto mb-5 flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <Link href="/teacher" className="btn-ghost">
          ↩ العودة إلى لوحة المعلم
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode("report")}
            className={`cursor-pointer rounded-xl border-2 px-4 py-2 text-sm font-black ${
              mode === "report"
                ? "border-ramadan-green bg-ramadan-green text-white"
                : "border-emerald-200 bg-white text-ramadan-deep"
            }`}
          >
            📄 التقرير التشخيصي
          </button>
          <button
            type="button"
            onClick={() => setMode("certificate")}
            className={`cursor-pointer rounded-xl border-2 px-4 py-2 text-sm font-black ${
              mode === "certificate"
                ? "border-ramadan-gold bg-ramadan-gold text-ramadan-deep"
                : "border-emerald-200 bg-white text-ramadan-deep"
            }`}
          >
            🎓 شهادة الطالب
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary"
          >
            🖨️ طباعة / حفظ PDF
          </button>
        </div>
      </div>

      <main className="mx-auto max-w-5xl">
        {mode === "certificate" ? (
          <CertificateCard
            name={attempt.certificateName || student.name}
            classroom={student.classroom}
            score={attempt.score}
            maxScore={attempt.maxScore}
            date={
              attempt.completedAt
                ? new Date(attempt.completedAt)
                : new Date(attempt.startedAt)
            }
            schoolName={school.schoolName}
            subjectName={school.subjectName}
            gradeName={school.gradeName}
            teacherName={school.teacherName}
            principalName={school.principalName}
          />
        ) : (
          <section className="space-y-6 rounded-3xl border border-emerald-200 bg-white p-6 shadow-lg sm:p-10 print:border-0 print:p-0 print:shadow-none">
            <style>{`
              @media print {
                @page { size: A4 portrait; margin: 10mm; }
              }
            `}</style>

            <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-ramadan-gold pb-4">
              <div>
                <p className="text-lg font-black text-ramadan-green">
                  🕌 {school.schoolName}
                </p>
                <p className="text-sm font-bold text-slate-600">
                  {school.subjectName} • {school.gradeName}
                </p>
              </div>
              <div className="text-left">
                <h1 className="font-amiri text-3xl font-bold text-ramadan-deep">
                  تقرير أداء الطالب — {LESSON_TITLE_VOCALIZED}
                </h1>
                <p className="text-xs font-bold text-slate-400">
                  محاولة #{attempt.id} • {formatDateTime(attempt.startedAt)}
                </p>
              </div>
            </header>

            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-ramadan-mint p-4 sm:grid-cols-4">
              <div>
                <p className="text-xs font-bold text-slate-500">اسم الطالب</p>
                <p className="text-xl font-black text-ramadan-deep">
                  {student.name}
                </p>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-500">الفصل</p>
                <p className="text-xl font-black text-ramadan-deep">
                  {student.classroom}
                </p>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-500">المجموع</p>
                <p className="text-xl font-black text-ramadan-deep">
                  {attempt.score} / {attempt.maxScore} ({attempt.percent}%)
                </p>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-500">
                  التقدير والمدة
                </p>
                <p className="text-xl font-black text-ramadan-gold-dark">
                  {attempt.completedAt
                    ? getGradeLabel(attempt.percent)
                    : "قيد التنفيذ"}{" "}
                  • {formatDuration(attempt.durationSec)}
                </p>
              </div>
            </div>

            <div>
              <h2 className="mb-3 text-lg font-black text-ramadan-deep">
                📍 تفصيل الأداء في المحطات الاثنتي عشرة
              </h2>
              <table className="w-full border-collapse text-right text-sm">
                <thead>
                  <tr className="bg-ramadan-mint font-black text-ramadan-deep">
                    <th className="border border-emerald-200 px-3 py-2">#</th>
                    <th className="border border-emerald-200 px-3 py-2">
                      المحطة
                    </th>
                    <th className="border border-emerald-200 px-3 py-2">
                      النقاط
                    </th>
                    <th className="border border-emerald-200 px-3 py-2">
                      عدد المحاولات
                    </th>
                    <th className="border border-emerald-200 px-3 py-2">
                      الزمن المستغرق
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {STATIONS.map((st, idx) => {
                    const res = byStation.get(idx);
                    return (
                      <tr
                        key={st.key}
                        className="odd:bg-white even:bg-emerald-50/30"
                      >
                        <td className="border border-emerald-100 px-3 py-2 font-bold">
                          {idx + 1}
                        </td>
                        <td className="border border-emerald-100 px-3 py-2 font-black text-slate-800">
                          {st.icon} {st.title}
                        </td>
                        <td className="border border-emerald-100 px-3 py-2 font-black text-ramadan-deep">
                          {res ? `${res.points} / ${st.maxPoints}` : "—"}
                        </td>
                        <td className="border border-emerald-100 px-3 py-2 font-bold">
                          {res
                            ? res.tries === 1
                              ? "من أول محاولة ✅"
                              : `${res.tries} محاولات`
                            : "لم تُنجز"}
                        </td>
                        <td className="border border-emerald-100 px-3 py-2 font-bold text-slate-500">
                          {res ? formatDuration(res.timeSec) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <footer className="flex justify-between pt-8 text-sm font-black text-ramadan-deep">
              <p>معلم/ـة المادة: {school.teacherName || "........................"}</p>
              <p>ولي الأمر: ........................</p>
            </footer>
          </section>
        )}
      </main>
    </div>
  );
}
