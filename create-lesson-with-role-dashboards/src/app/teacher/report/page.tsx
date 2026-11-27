"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { formatDateTime, formatDuration, formatGregorianDate } from "@/lib/format";
import {
  LESSON_NUMBER,
  LESSON_PAGES,
  LESSON_TITLE_VOCALIZED,
  getGradeLabel,
} from "@/lib/lesson";
import type { TeacherOverviewData } from "@/lib/overview-data";
import {
  UnauthorizedError,
  getTeacherToken,
  teacherFetch,
} from "@/lib/teacher-client";

function ClassReportContent() {
  const searchParams = useSearchParams();
  const classroom = searchParams.get("classroom") ?? "";
  const [data, setData] = useState<TeacherOverviewData | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);

  useEffect(() => {
    if (!getTeacherToken()) {
      setUnauthorized(true);
      return;
    }
    teacherFetch(
      `/api/teacher/overview?classroom=${encodeURIComponent(classroom)}`
    )
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && d.data) setData(d.data);
      })
      .catch((err) => {
        if (err instanceof UnauthorizedError) setUnauthorized(true);
      });
  }, [classroom]);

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

  if (!data) {
    return (
      <main className="grid min-h-screen place-items-center">
        <p className="text-lg font-black text-ramadan-deep">
          ⏳ جارٍ تجهيز تقرير الشعبة...
        </p>
      </main>
    );
  }

  const school = data.settings.school;

  return (
    <div className="min-h-screen bg-ramadan-cream px-4 py-6">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
        }
      `}</style>

      <div className="no-print mx-auto mb-5 flex max-w-5xl items-center justify-between">
        <Link
          href={`/teacher${classroom ? `?classroom=${encodeURIComponent(classroom)}` : ""}`}
          className="btn-ghost"
        >
          ↩ العودة إلى لوحة المعلم
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="btn-primary"
        >
          🖨️ طباعة التقرير / حفظ PDF
        </button>
      </div>

      <main className="mx-auto max-w-5xl space-y-6 rounded-3xl border border-emerald-200 bg-white p-6 shadow-lg sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-ramadan-gold pb-4">
          <div>
            <p className="text-lg font-black text-ramadan-green">
              🕌 {school.schoolName}
            </p>
            <p className="text-sm font-bold text-slate-600">
              {school.subjectName} • {school.gradeName} •{" "}
              {classroom || "جميع الشعب"}
            </p>
            <p className="text-xs font-bold text-slate-400">
              تاريخ التقرير: {formatGregorianDate(new Date())}
            </p>
          </div>
          <div className="text-left">
            <h1 className="font-amiri text-3xl font-bold text-ramadan-deep">
              تقرير متابعة درس «{LESSON_TITLE_VOCALIZED}»
            </h1>
            <p className="text-xs font-black text-ramadan-green">
              الدرس {LESSON_NUMBER} • ص {LESSON_PAGES}
            </p>
          </div>
        </header>

        <section className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {[
            { label: "الطلاب", value: data.totals.students },
            { label: "المحاولات", value: data.totals.attempts },
            { label: "مكتملة", value: data.totals.completed },
            { label: "قيد التنفيذ", value: data.totals.inProgress },
            { label: "متوسط النسبة", value: `${data.totals.avgPercent}%` },
            { label: "شهادات", value: data.totals.certificates },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-3 text-center"
            >
              <p className="text-xl font-black text-ramadan-deep">{k.value}</p>
              <p className="text-xs font-bold text-slate-500">{k.label}</p>
            </div>
          ))}
        </section>

        <section>
          <h2 className="mb-2 text-lg font-black text-ramadan-deep">
            📍 ملخص إتقان المحطات الاثنتي عشرة
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {data.stationStats.map((s) => (
              <div
                key={s.key}
                className="rounded-xl border border-emerald-100 px-3 py-2 text-xs"
              >
                <div className="flex justify-between font-black text-slate-700">
                  <span>
                    {s.index + 1}. {s.title}
                  </span>
                  <span>{s.answered ? `${s.avgPercent}%` : "—"}</span>
                </div>
                <p className="mt-0.5 text-[11px] font-bold text-slate-400">
                  أنجزها {s.answered} • من أول محاولة {s.firstTryCorrect}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-black text-ramadan-deep">
            🧒 كشف درجات الطلاب ({data.students.length})
          </h2>
          <table className="w-full border-collapse text-right text-xs sm:text-sm">
            <thead>
              <tr className="bg-ramadan-mint font-black text-ramadan-deep">
                <th className="border border-emerald-200 px-3 py-2">#</th>
                <th className="border border-emerald-200 px-3 py-2">اسم الطالب</th>
                <th className="border border-emerald-200 px-3 py-2">الفصل</th>
                <th className="border border-emerald-200 px-3 py-2">أفضل درجة</th>
                <th className="border border-emerald-200 px-3 py-2">النسبة</th>
                <th className="border border-emerald-200 px-3 py-2">التقدير</th>
                <th className="border border-emerald-200 px-3 py-2">المدة</th>
                <th className="border border-emerald-200 px-3 py-2">آخر نشاط</th>
              </tr>
            </thead>
            <tbody>
              {data.students.map((stu, idx) => {
                const best = stu.best;
                return (
                  <tr key={stu.id} className="odd:bg-white even:bg-slate-50">
                    <td className="border border-emerald-100 px-3 py-2 font-bold">
                      {idx + 1}
                    </td>
                    <td className="border border-emerald-100 px-3 py-2 font-black text-slate-800">
                      {stu.name}
                    </td>
                    <td className="border border-emerald-100 px-3 py-2 font-bold">
                      {stu.classroom}
                    </td>
                    <td className="border border-emerald-100 px-3 py-2 font-black text-ramadan-deep">
                      {best ? `${best.score}/${best.maxScore}` : "—"}
                    </td>
                    <td className="border border-emerald-100 px-3 py-2 font-bold">
                      {best ? `${best.percent}%` : "—"}
                    </td>
                    <td className="border border-emerald-100 px-3 py-2 font-bold">
                      {best && best.completedAt
                        ? getGradeLabel(best.percent)
                        : "لم يكمل"}
                    </td>
                    <td className="border border-emerald-100 px-3 py-2 font-bold">
                      {best ? formatDuration(best.durationSec) : "—"}
                    </td>
                    <td className="border border-emerald-100 px-3 py-2 text-xs font-bold text-slate-500">
                      {formatDateTime(stu.lastActivity)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <footer className="flex justify-between pt-8 text-sm font-black text-ramadan-deep">
          <div>
            <p>معلم/ـة المادة: {school.teacherName || "........................"}</p>
          </div>
          <div>
            <p>مدير/ـة المدرسة: {school.principalName || "........................"}</p>
          </div>
        </footer>
      </main>
    </div>
  );
}

export default function ClassReportPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center font-bold">جارٍ التحميل...</div>}>
      <ClassReportContent />
    </Suspense>
  );
}
