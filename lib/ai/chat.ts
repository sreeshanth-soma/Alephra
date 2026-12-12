// What /api/chat and /api/voice/respond share: check the request, load the user's records, run the symptom check,
// and build the prompt. They differ only in how the answer goes back (streamed text vs one spoken reply).
import type { ModelMessage } from "ai";
import { z } from "zod";
import { symptomReply } from "./chat-safety";
import { buildChatContext } from "./health-context";
import { loadHealthRecords } from "./health-records";

export const chatRequestSchema = z.object({
  /** The conversation so far, ending with the user's question. */
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(8000) }))
    .min(1)
    .max(100)
    .refine((m) => m.at(-1)!.role === "user", "The last message must be the user's question."),
  /** The report the user has open, if any (MedicalReport id). */
  selectedReportId: z.string().max(100).optional(),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;

/** Earlier messages sent with each question: enough for follow-ups like "and before that?" (3 exchanges). */
const HISTORY_MESSAGES = 6;

export type Prepared =
  | { kind: "fixed"; question: string; text: string }
  | { kind: "model"; question: string; system: string; messages: ModelMessage[] };

const todayInIndia = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export async function prepareAnswer(email: string, req: ChatRequest, voice?: { language: string }): Promise<Prepared> {
  const question = req.messages.at(-1)!.content;
  const history = req.messages
    .slice(0, -1)
    .slice(-HISTORY_MESSAGES)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  const records = await loadHealthRecords(email, req.selectedReportId);

  const fixed = symptomReply(question, records.recordsText);
  if (fixed) return { kind: "fixed", question, text: fixed.text };

  const { system, messages } = await buildChatContext({ ...records, history, question, today: todayInIndia(), voice });
  return { kind: "model", question, system, messages };
}
