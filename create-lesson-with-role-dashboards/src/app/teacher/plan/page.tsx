"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BOOK_MODEL_ANSWERS,
  HERO_CHIPS,
  LESSON_NUMBER,
  LESSON_OBJECTIVES,
  LESSON_PAGES,
  LESSON_TITLE_PLAIN,
  LESSON_TITLE_VOCALIZED,
  TEACHING_STRATEGIES,
} from "@/lib/lesson";
import { DEFAULT_SETTINGS, normalizeSettings } from "@/lib/settings";

export default function LessonPlanPage() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.settings) setSettings(normalizeSettings(d.settings));
      })
      .catch(() => {});
  }, []);

  const school = settings.school;

  return (
    <div className="min-h-screen bg-ramadan-cream px-4 py-6">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
        }
      `}</style>

      <div className="no-print mx-auto mb-5 flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <Link href="/teacher" className="btn-ghost">
          ↩ العودة إلى لوحة المعلم
        </Link>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary"
          >
            🖨️ طباعة الخطة والحلول / حفظ PDF
          </button>
        </div>
      </div>

      <main className="mx-auto max-w-5xl space-y-6 rounded-3xl border border-emerald-200 bg-white p-6 shadow-lg sm:p-10 print:border-0 print:p-0 print:shadow-none">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-ramadan-gold pb-5">
          <div>
            <p className="text-lg font-black text-ramadan-green">
              🕌 {school.schoolName}
            </p>
            <p className="text-sm font-bold text-slate-600">
              {school.subjectName} • {school.gradeName} •{" "}
              {school.classrooms.join(" / ")}
            </p>
            {school.teacherName && (
              <p className="mt-1 text-xs font-black text-ramadan-deep">
                إعداد المعلم/ـة: {school.teacherName}
              </p>
            )}
          </div>
          <div className="rounded-2xl bg-ramadan-mint px-5 py-3 text-center">
            <p className="text-xs font-black text-ramadan-green">
              الدرس {LESSON_NUMBER} • ص {LESSON_PAGES}
            </p>
            <h1 className="font-amiri text-3xl font-bold text-ramadan-deep">
              خطة درس «{LESSON_TITLE_VOCALIZED}»
            </h1>
          </div>
        </header>

        {/* Chips */}
        <div className="flex flex-wrap gap-2">
          {HERO_CHIPS.map((c) => (
            <span key={c.label} className="chip text-xs">
              <span>{c.icon}</span> {c.label}
            </span>
          ))}
        </div>

        {/* Objectives */}
        <section>
          <h2 className="mb-3 text-xl font-black text-ramadan-deep">
            🎯 الأهداف السلوكية للدرس
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {LESSON_OBJECTIVES.map((obj, i) => (
              <li
                key={i}
                className="rounded-2xl border border-emerald-100 bg-emerald-50/40 px-4 py-2.5 text-sm font-bold text-slate-800"
              >
                {i + 1}. {obj}
              </li>
            ))}
          </ul>
        </section>

        {/* Strategies Table */}
        <section>
          <h2 className="mb-3 text-xl font-black text-ramadan-deep">
            📚 استراتيجيات التدريس المطبقة في الرحلة
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-emerald-100">
            <table className="w-full text-right text-sm">
              <thead className="bg-ramadan-mint font-black text-ramadan-deep">
                <tr>
                  <th className="px-3 py-2.5">الاستراتيجية</th>
                  <th className="px-3 py-2.5">الوصف</th>
                  <th className="px-3 py-2.5">موضع التطبيق</th>
                  <th className="px-3 py-2.5">دور المعلم</th>
                </tr>
              </thead>
              <tbody>
                {TEACHING_STRATEGIES.map((st) => (
                  <tr
                    key={st.name}
                    className="border-t border-emerald-100 odd:bg-white even:bg-emerald-50/25"
                  >
                    <td className="px-3 py-2.5 font-black text-ramadan-deep">
                      {st.icon} {st.name}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-slate-700">
                      {st.desc}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-ramadan-green">
                      {st.stations}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-slate-600">
                      {st.how}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 45-min Timeline */}
        <section>
          <h2 className="mb-3 text-xl font-black text-ramadan-deep">
            🕒 سير الحصة الدراسية (45 دقيقة)
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-emerald-100 bg-ramadan-sand p-4">
              <p className="font-black text-ramadan-gold-dark">
                1. التمهيد والتهيئة (5 دقائق)
              </p>
              <p className="mt-1 text-sm font-bold leading-relaxed text-slate-700">
                عرض مشهد الكعبة المشرفة وسؤال الطلاب عن الركن الخامس من أركان الإسلام، وربطه بما يشاهدونه في موسم الحج.
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
              <p className="font-black text-ramadan-deep">
                2. العرض والتفاعل (28 دقيقة)
              </p>
              <p className="mt-1 text-sm font-bold leading-relaxed text-slate-700">
                المحطات 1–6: معنى الحج ودليل وجوبه من سورة آل عمران (97). المحطات 7–10: فضل الحج المبرور والإخلاص والمتابعة والإضاءة. المحطتان 11–12: نشاط رؤية السعودية 2030 وبرنامج خدمة ضيوف الرحمن.
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-100 bg-amber-50/60 p-4">
              <p className="font-black text-amber-900">
                3. التقويم والغلق (12 دقيقة)
              </p>
              <p className="mt-1 text-sm font-bold leading-relaxed text-slate-700">
                تشغيل مسابقة المجموعتين أو مسابقة الأجهزة لمراجعة أسئلة التقويم الثلاثة ص 39، وتكريم الحاصلين على شهادة «بطل {LESSON_TITLE_PLAIN}».
              </p>
            </div>
          </div>
        </section>

        {/* Model Answers for Book Pages 38-39 */}
        <section>
          <h2 className="mb-3 text-xl font-black text-ramadan-deep">
            ✅ الإجابات النموذجية لأنشطة وتقويم الكتاب (ص ٣٨ – ٣٩)
          </h2>
          <div className="space-y-3">
            {Object.values(BOOK_MODEL_ANSWERS).map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-emerald-200 bg-white p-4"
              >
                <p className="font-black text-ramadan-deep">{item.question}</p>
                <p className="mt-1.5 whitespace-pre-line text-sm font-extrabold leading-relaxed text-emerald-800">
                  الإجابة: {item.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
