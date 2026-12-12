import { generateText, Output } from "ai";
import { z } from "zod";
import { fail, overDailyLimit, sessionUser } from "@/lib/api";
import { reportModel, reportProviderOptions } from "@/lib/ai/models";
import { reportExtractionSchema } from "@/lib/ai/report-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({ reportText: z.string().trim().min(1).max(100_000) });
const outputSchema = reportExtractionSchema.pick({ medicines: true });

/**
 * POST /api/extract-medicines { reportText } -> { medicines }
 * Only for reports saved before upload read medicines into the report (the dashboard uses the stored list otherwise).
 * Same model and medicine fields as upload (lib/ai/extract-report.ts).
 */
export async function POST(req: Request) {
  const email = (await sessionUser())?.email;
  if (!email) return fail(401, "unauthorized", "Sign in to read medicines from a report.");

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "bad_request", "Send the report text (up to 100,000 characters).");
  const limited = await overDailyLimit(email, "report");
  if (limited) return limited;

  try {
    const { output } = await generateText({
      model: reportModel(),
      providerOptions: reportProviderOptions(),
      output: Output.object({ schema: outputSchema }),
      system:
        "List the medicines prescribed in this medical report, as printed. Leave out tests, diagnoses and anything " +
        "that is not a medicine. Return an empty list if no medicine is prescribed.",
      prompt: parsed.data.reportText,
    });
    return Response.json({ medicines: output.medicines });
  } catch (err) {
    console.error("extract-medicines failed:", err);
    return fail(502, "model_error", "Couldn't read medicines from this report. Please try again.");
  }
}
