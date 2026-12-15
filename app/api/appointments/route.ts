// Appointments the user adds on Care, and deleting the older ones from the care plan.
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { fail, sessionUser, sessionUserId, text } from "@/lib/api";

export const dynamic = "force-dynamic";

const instant = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? new Date(v) : null);

export async function POST(req: NextRequest) {
  const userId = await sessionUserId();
  if (!userId) return fail(401, "unauthorized", "Sign in to add appointments.");
  const body = await req.json().catch(() => null);
  const title = text(body?.title, 200),
    place = text(body?.place ?? "", 200),
    notes = text(body?.notes ?? "", 1000),
    at = instant(body?.at);
  if (!title || place === null || notes === null || !at)
    return fail(400, "invalid", "Add who the appointment is with, and a date and time.");
  const appointment = await prisma.appointment.create({
    // Stored with a nominal half hour, the length the calendar link uses.
    data: {
      userId,
      title,
      location: place || null,
      description: notes || null,
      startTime: at,
      endTime: new Date(at.getTime() + 30 * 60_000),
    },
    select: { id: true },
  });
  return Response.json({ id: appointment.id });
}

/** ?id= for an appointment added here; add &kind=visit for one from the old care plan. */
export async function DELETE(req: NextRequest) {
  const user = await sessionUser();
  if (!user) return fail(401, "unauthorized", "Sign in to change appointments.");
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return fail(400, "invalid", "Missing the appointment.");
  const { count } =
    req.nextUrl.searchParams.get("kind") === "visit"
      ? await prisma.carePlanAppointment.deleteMany({ where: { id, userEmail: user.email } })
      : await prisma.appointment.deleteMany({ where: { id, user: { email: user.email } } });
  return count ? Response.json({ ok: true }) : fail(404, "not_found", "That appointment no longer exists.");
}
