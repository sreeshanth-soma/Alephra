import { generateText } from "ai";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { checkAnswer } from "@/lib/ai/chat-safety";
import { chatRequestSchema, prepareAnswer } from "@/lib/ai/chat";
import { voiceModel, voiceProviderOptions } from "@/lib/ai/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Languages Sarvam speech-to-text reports and text-to-speech speaks.
const LANGUAGES: Record<string, string> = {
  "en-IN": "English",
  "hi-IN": "Hindi",
  "bn-IN": "Bengali",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
  "mr-IN": "Marathi",
  "gu-IN": "Gujarati",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
  "pa-IN": "Punjabi",
  "od-IN": "Odia",
};

const bodySchema = chatRequestSchema.and(z.object({ language: z.string().max(10).optional() }));

const fail = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });

/** Spoken text: no markdown, line breaks become pauses. */
const forSpeech = (text: string) =>
  text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/#{1,6}\s*/g, "")
    .replace(/`(.*?)`/g, "$1")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, " ")
    .replace(/\.\s*\./g, ".")
    .trim();

/**
 * POST /api/voice/respond { messages, selectedReportId?, language? } -> { text }: one spoken reply from the signed-in
 * user's own records, with the same context and safety checks as chat. Replaces /api/voice/gemini-chat, which made two
 * model calls in a row and searched a Pinecone namespace shared by all users.
 */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) return fail(401, "unauthorized", "Sign in to talk about your reports.");

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "bad_request", parsed.error.issues[0]?.message ?? "Invalid request.");
  const language = LANGUAGES[parsed.data.language ?? "en-IN"] ?? "English";

  try {
    const prepared = await prepareAnswer(email, parsed.data, { language });
    if (prepared.kind === "fixed") return Response.json({ text: forSpeech(prepared.text) });

    const { text } = await generateText({
      model: voiceModel(),
      system: prepared.system,
      messages: prepared.messages,
      providerOptions: voiceProviderOptions(),
      abortSignal: req.signal,
    });
    return Response.json({ text: forSpeech(checkAnswer(prepared.question, text) ?? text) });
  } catch (err) {
    if (req.signal.aborted) return new Response(null, { status: 499 });
    console.error("voice/respond failed:", err);
    return fail(502, "model_error", "Couldn't answer just now. Please try again.");
  }
}
