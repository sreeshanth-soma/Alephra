// Reminders the user adds on Care. Alephra lists them; notifications come from the user's own calendar.
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { fail, sessionUserId, text } from "@/lib/api";

export const dynamic = "force-dynamic";

const instant = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? new Date(v) : null);

export async function POST(req: NextRequest) {
  const userId = await sessionUserId();
  if (!userId) return fail(401, "unauthorized", "Sign in to add reminders.");
  const body = await req.json().catch(() => null);
  const title = text(body?.title, 200),
    note = text(body?.note ?? "", 500),
    at = instant(body?.at);
  if (!title || note === null || !at) return fail(400, "invalid", "Add what to be reminded of, and a date and time.");
  const reminder = await prisma.reminder.create({
    data: { userId, title, description: note || null, reminderTime: at },
    select: { id: true },
  });
  return Response.json({ id: reminder.id });
}

/** Mark a reminder done, or not done. */
export async function PATCH(req: NextRequest) {
  const userId = await sessionUserId();
  if (!userId) return fail(401, "unauthorized", "Sign in to change reminders.");
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string" || typeof body?.done !== "boolean") return fail(400, "invalid", "Missing the reminder.");
  const { count } = await prisma.reminder.updateMany({ where: { id: body.id, userId }, data: { isCompleted: body.done } });
  return count ? Response.json({ ok: true }) : fail(404, "not_found", "That reminder no longer exists.");
}

export async function DELETE(req: NextRequest) {
  const userId = await sessionUserId();
  if (!userId) return fail(401, "unauthorized", "Sign in to change reminders.");
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return fail(400, "invalid", "Missing the reminder.");
  const { count } = await prisma.reminder.deleteMany({ where: { id, userId } });
  return count ? Response.json({ ok: true }) : fail(404, "not_found", "That reminder no longer exists.");
}
