import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

/** The error shape of the AI and voice routes: { error: { code, message } }, with a message fit to show the user. */
export const fail = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

/** The signed-in user, or null. Every route that spends AI or speech credits returns 401 without one. */
export async function sessionUser(): Promise<{ email: string; name: string | null; image: string | null } | null> {
  const user = (await getServerSession(authOptions))?.user;
  return user?.email ? { email: user.email, name: user.name ?? null, image: user.image ?? null } : null;
}

/**
 * The signed-in user's database id, by email. The session's own user.id is the Google account id, not this one.
 * Creates the row on first use, as the report, lab and vitals routes do.
 */
export async function sessionUserId(): Promise<string | null> {
  const user = await sessionUser();
  if (!user) return null;
  const row = await prisma.user.upsert({
    where: { email: user.email },
    update: {},
    create: { email: user.email, name: user.name, image: user.image },
    select: { id: true },
  });
  return row.id;
}

/** A trimmed string of at most max characters, or null when it isn't one. */
export function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t.length <= max ? t : null;
}

/**
 * Uses allowed per user per day (India time), so one account can't run up the Azure and Sarvam bills.
 * chat: chat and voice answers. report: report uploads and reading medicines. speech: speech-to-text and text-to-speech.
 */
const DAILY_LIMITS = { chat: 200, report: 30, speech: 400 } as const;
export type UsageKind = keyof typeof DAILY_LIMITS;
const USES: Record<UsageKind, string> = { chat: "questions", report: "report reads", speech: "voice requests" };

/**
 * Counts one use, then returns a 429 response if the user is over today's limit, or null to go ahead.
 * Counted by email: a signed-in user has no User row until they first save something. If the count can't be
 * written (database down), the request goes ahead rather than voice and chat failing with it.
 */
export async function overDailyLimit(email: string, kind: UsageKind): Promise<Response | null> {
  try {
    const [row] = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "AiUsage" ("email", "day", "kind", "count")
      VALUES (${email}, (now() AT TIME ZONE 'Asia/Kolkata')::date, ${kind}, 1)
      ON CONFLICT ("email", "day", "kind") DO UPDATE SET "count" = "AiUsage"."count" + 1
      RETURNING "count"`;
    if (row.count <= DAILY_LIMITS[kind]) return null;
  } catch (err) {
    console.error("daily limit: couldn't count a use:", err);
    return null;
  }
  const limit = DAILY_LIMITS[kind];
  return fail(429, "daily_limit", `You've reached today's limit of ${limit} ${USES[kind]}. It resets at midnight, India time.`);
}
