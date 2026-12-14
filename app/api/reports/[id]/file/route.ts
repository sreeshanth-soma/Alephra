import prisma from "@/lib/prisma";
import { fail, sessionUser } from "@/lib/api";

export const dynamic = "force-dynamic";

// The types upload accepts (app/api/reports/analyze/route.ts); anything else stored is not served.
const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

/** GET /api/reports/[id]/file: the original file of one of the user's reports, to view in the browser. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await sessionUser();
  if (!user) return fail(401, "unauthorized", "Sign in to open your reports.");

  const report = await prisma.medicalReport.findFirst({
    where: { id: params.id, user: { email: user.email } },
    select: { fileName: true, fileUrl: true },
  });
  const match = report?.fileUrl?.match(/^data:([^;,]+);base64,/);
  if (!report || !match || !TYPES.includes(match[1])) return fail(404, "not_found", "The original file isn't stored for this report.");

  const bytes = Buffer.from(report.fileUrl!.slice(match[0].length), "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": match[1],
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(report.fileName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
