import {
  getAttemptReportById,
  getTeacherOverviewData,
} from "@/lib/overview-data";
import { isTeacherAuthorized } from "@/lib/teacher-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await isTeacherAuthorized(req))) {
    return Response.json({ ok: false, error: "غير مصرح" }, { status: 401 });
  }

  try {
    const url = new URL(req.url);
    const attemptIdParam = url.searchParams.get("attemptId");
    if (attemptIdParam) {
      const attemptId = Number(attemptIdParam);
      if (!Number.isInteger(attemptId) || attemptId <= 0) {
        return Response.json({ ok: false, error: "محاولة غير صالحة" }, { status: 400 });
      }
      const report = await getAttemptReportById(attemptId);
      if (!report) {
        return Response.json({ ok: false, error: "المحاولة غير موجودة" }, { status: 404 });
      }
      return Response.json({ ok: true, report });
    }

    const classroom = url.searchParams.get("classroom") ?? "";
    const data = await getTeacherOverviewData(classroom);
    return Response.json({ ok: true, data });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "تعذر جلب البيانات",
      },
      { status: 500 }
    );
  }
}
