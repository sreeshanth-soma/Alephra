// Vitals the user records on Care. Heart rate and SpO2 are required by the table; the rest are optional.
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { fail, sessionUserId } from "@/lib/api";

export const dynamic = "force-dynamic";

/** A number within [min, max], undefined when left empty, or NaN when it's out of range or not a number. */
function measure(v: unknown, min: number, max: number, whole: boolean): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max || (whole && !Number.isInteger(n))) return NaN;
  return n;
}

export async function POST(req: NextRequest) {
  const userId = await sessionUserId();
  if (!userId) return fail(401, "unauthorized", "Sign in to record vitals.");
  const body = await req.json().catch(() => null);

  const date = typeof body?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : null;
  // A day ahead of the server's date allows for time zones east of UTC.
  const latest = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  if (!date || Number.isNaN(Date.parse(date)) || date > latest) return fail(400, "invalid", "Choose a date that isn't in the future.");

  const heartRate = measure(body.heartRate, 20, 250, true);
  const spo2 = measure(body.spo2, 50, 100, true);
  const systolic = measure(body.systolic, 50, 260, true);
  const diastolic = measure(body.diastolic, 30, 160, true);
  const weight = measure(body.weight, 1, 400, false);
  const temperature = measure(body.temperature, 30, 45, false);
  if (heartRate === undefined || spo2 === undefined) return fail(400, "invalid", "Heart rate and SpO2 are needed.");
  if ([heartRate, spo2, systolic, diastolic, weight, temperature].some((n) => Number.isNaN(n)))
    return fail(400, "invalid", "One of the values is outside the range that can be recorded.");
  if ((systolic === undefined) !== (diastolic === undefined)) return fail(400, "invalid", "Enter both blood pressure numbers, or neither.");

  const vital = await prisma.vital.create({
    data: {
      userId,
      date: new Date(`${date}T00:00:00Z`),
      heartRate,
      spo2,
      bpSystolic: systolic ?? null,
      bpDiastolic: diastolic ?? null,
      weight: weight ?? null,
      temperature: temperature ?? null,
    },
    select: { id: true },
  });
  return Response.json({ id: vital.id });
}

/** Delete one entry by id. */
export async function DELETE(req: NextRequest) {
  const userId = await sessionUserId();
  if (!userId) return fail(401, "unauthorized", "Sign in to change vitals.");
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return fail(400, "invalid", "Missing the entry.");
  const { count } = await prisma.vital.deleteMany({ where: { id, userId } });
  return count ? Response.json({ ok: true }) : fail(404, "not_found", "That entry no longer exists.");
}
