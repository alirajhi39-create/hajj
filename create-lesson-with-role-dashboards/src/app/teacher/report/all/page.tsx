"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { formatDateTime, formatDuration } from "@/lib/format";
import {
  LESSON_TITLE_VOCALIZED,
  STATIONS,
  getGradeLabel,
} from "@/lib/lesson";
import type { TeacherOverviewData } from "@/lib/overview-data";
import {
  UnauthorizedError,
  getTeacherToken,
  teacherFetch,
} from "@/lib/teacher-client";

function AllReportsContent() {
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
          ⏳ جارٍ تجهيز تقارير جميع الطلاب...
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
          .page-break { break-after: page; page-break-after: always; }
        }
      `}</style>

      <div className="no-print mx-auto mb-5 flex max-w-5xl items-center justify-between">
        <Link href="/teacher" className="btn-ghost">
          ↩ العودة إلى لوحة المعلم
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="btn-primary"
        >
          🖨️ طباعة جميع التقارير ({data.students.length})
        </button>
      </div>

      <main className="mx-auto max-w-5xl space-y-6">
        {data.students.length === 0 && (
          <div className="card p-10 text-center font-black text-slate-500">
            لا يوجد طلاب بعد لطباعة تقاريرهم.
          </div>
        )}

        {data.students.map((stu, sIdx) => {
          const best = stu.best ?? stu.latest;
          const byStation = new Map(
            (best?.results ?? []).map((r) => [r.stationIndex, r])
          );

          return (
            <section
              key={stu.id}
              className={`rounded-3xl border border-emerald-200 bg-white p-6 shadow-md sm:p-8 print:border print:shadow-none ${
                sIdx < data.students.length - 1 ? "page-break" : ""
              }`}
            >
              <header className="flex items-center justify-between border-b-2 border-ramadan-gold pb-4">
                <div>
                  <p className="font-black text-ramadan-green">
                    🕌 {school.schoolName}
                  </p>
                  <p className="text-xs font-bold text-slate-500">
                    {school.subjectName} • {school.gradeName}
                  </p>
                </div>
                <div className="text-left">
                  <p className="font-amiri text-2xl font-bold text-ramadan-deep">
                    بطاقة أداء الطالب — {LESSON_TITLE_VOCALIZED}
                  </p>
                </div>
              </header>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-ramadan-mint/60 p-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs font-bold text-slate-500">الطالب</p>
                  <p className="text-lg font-black text-ramadan-deep">
                    {stu.name}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-500">الفصل</p>
                  <p className="text-lg font-black text-ramadan-deep">
                    {stu.classroom}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-500">النتيجة</p>
                  <p className="text-lg font-black text-ramadan-deep">
                    {best
                      ? `${best.score}/${best.maxScore} (${best.percent}%)`
                      : "لم يبدأ"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-500">التقدير والوقت</p>
                  <p className="text-lg font-black text-ramadan-gold-dark">
                    {best && best.completedAt
                      ? `${getGradeLabel(best.percent)} • ${formatDuration(best.durationSec)}`
                      : "قيد التنفيذ"}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {STATIONS.map((st, idx) => {
                  const r = byStation.get(idx);
                  return (
                    <div
                      key={st.key}
                      className="rounded-xl border border-emerald-100 p-2.5 text-xs"
                    >
                      <p className="font-black text-slate-800">
                        {st.icon} {idx + 1}. {st.title}
                      </p>
                      <p className="mt-1 font-bold text-ramadan-green">
                        {r
                          ? `${r.points}/${st.maxPoints} • ${
                              r.tries === 1
                                ? "إتقان من أول محاولة ✅"
                                : `${r.tries} محاولات`
                            }`
                          : "لم تُنجز"}
                      </p>
                    </div>
                  );
                })}
              </div>

              <p className="mt-4 text-xs font-bold text-slate-400">
                آخر نشاط: {formatDateTime(stu.lastActivity)}
              </p>
            </section>
          );
        })}
      </main>
    </div>
  );
}

export default function AllReportsPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center font-bold">جارٍ التحميل...</div>}>
      <AllReportsContent />
    </Suspense>
  );
}
