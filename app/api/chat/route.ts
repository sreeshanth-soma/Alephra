import { streamText } from "ai";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { checkAnswer } from "@/lib/ai/chat-safety";
import { chatRequestSchema, prepareAnswer } from "@/lib/ai/chat";
import { chatModel, chatProviderOptions } from "@/lib/ai/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/chat { messages, selectedReportId? }: answers from the signed-in user's own records, loaded here.
 * Streams newline-delimited JSON, one ChatEvent per line.
 * Replaces /api/medichatgemini, which searched one Pinecone namespace shared by all users and trusted report text
 * sent by the browser.
 */
export type ChatEvent =
  | { type: "text"; delta: string }
  | { type: "replace"; text: string } // the answer failed a safety check; show this instead
  | { type: "done" }
  | { type: "error"; message: string };

const fail = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) return fail(401, "unauthorized", "Sign in to chat about your reports.");

  const parsed = chatRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "bad_request", parsed.error.issues[0]?.message ?? "Invalid request.");

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          // The client went away; the abort signal stops the model call.
        }
      };
      try {
        const prepared = await prepareAnswer(email, parsed.data);
        if (prepared.kind === "fixed") {
          send({ type: "text", delta: prepared.text });
        } else {
          const result = streamText({
            model: chatModel(),
            system: prepared.system,
            messages: prepared.messages,
            providerOptions: chatProviderOptions(),
            abortSignal: req.signal,
          });
          let answer = "";
          for await (const delta of result.textStream) {
            answer += delta;
            send({ type: "text", delta });
          }
          const replacement = checkAnswer(prepared.question, answer);
          if (replacement) send({ type: "replace", text: replacement });
        }
        send({ type: "done" });
      } catch (err) {
        if (!req.signal.aborted) {
          console.error("chat failed:", err);
          send({ type: "error", message: "Couldn't answer just now. Please try again." });
        }
      } finally {
        try {
          controller.close();
        } catch {}
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
