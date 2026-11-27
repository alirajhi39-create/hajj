import { formatDateTime, formatDuration } from "@/lib/format";
import { STATIONS, getGradeLabel } from "@/lib/lesson";
import { getTeacherOverviewData } from "@/lib/overview-data";
import { isTeacherAuthorized } from "@/lib/teacher-auth";

export const dynamic = "force-dynamic";

function csvCell(val: string | number): string {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: Request) {
  if (!(await isTeacherAuthorized(req))) {
    return new Response("Unauthorized", { status: 401 });
  }

  const url = new URL(req.url);
  const classroom = url.searchParams.get("classroom") ?? "";
  const data = await getTeacherOverviewData(classroom);

  const headers = [
    "#",
    "اسم الطالب",
    "الفصل / الشعبة",
    "عدد المحاولات",
    "الرحلات المكتملة",
    "أفضل درجة",
    "الدرجة العظمى",
    "النسبة المئوية",
    "التقدير",
    "المدة الزمنية",
    "آخر نشاط",
    ...STATIONS.map((s, idx) => `محطة ${idx + 1}: ${s.title}`),
  ];

  const lines = [headers.map(csvCell).join(",")];

  data.students.forEach((stu, idx) => {
    const best = stu.best;
    const resultMap = new Map(
      (best?.results ?? []).map((r) => [r.stationIndex, r])
    );

    const row: Array<string | number> = [
      idx + 1,
      stu.name,
      stu.classroom,
      stu.attempts.length,
      stu.completedCount,
      best ? best.score : 0,
      best ? best.maxScore : 140,
      best ? `${best.percent}%` : "0%",
      best && best.completedAt ? getGradeLabel(best.percent) : "لم يكمل",
      best ? formatDuration(best.durationSec) : "—",
      formatDateTime(stu.lastActivity),
      ...STATIONS.map((st, sIdx) => {
        const res = resultMap.get(sIdx);
        return res ? `${res.points}/${st.maxPoints}` : "—";
      }),
    ];

    lines.push(row.map(csvCell).join(","));
  });

  const bom = "\uFEFF";
  const csvContent = bom + lines.join("\r\n");

  return new Response(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="hajj-report.csv"`,
    },
  });
}
