// Medicines the user adds on Care, and the prescriptions typed in by hand on the old Care page (delete only).
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { fail, sessionUser, text } from "@/lib/api";

export const dynamic = "force-dynamic";

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export async function POST(req: NextRequest) {
  const user = await sessionUser();
  if (!user) return fail(401, "unauthorized", "Sign in to add medicines.");
  const body = await req.json().catch(() => null);
  const name = text(body?.name, 120),
    dosage = text(body?.dosage ?? "", 60),
    frequency = text(body?.frequency ?? "", 120);
  const times = Array.isArray(body?.times)
    ? body.times.filter((t: unknown) => typeof t === "string" && /^\d{2}:\d{2}$/.test(t)).slice(0, 6)
    : [];
  const endDate = body?.endDate ? (isDay(body.endDate) ? body.endDate : null) : "";
  if (!name || dosage === null || frequency === null || !isDay(body?.startDate) || endDate === null)
    return fail(400, "invalid", "Add the medicine's name and the date you started it.");
  if (endDate && endDate < body.startDate) return fail(400, "invalid", "The end date is before the start date.");

  const medicine = await prisma.medication.create({
    data: {
      userEmail: user.email,
      name,
      dosage,
      frequency,
      time: JSON.stringify(times),
      startDate: body.startDate,
      endDate: endDate || null,
    },
    select: { id: true },
  });
  return Response.json({ id: medicine.id });
}

/** ?id= for a medicine added here; ?prescription= for a prescription typed in on the old Care page. */
export async function DELETE(req: NextRequest) {
  const user = await sessionUser();
  if (!user) return fail(401, "unauthorized", "Sign in to change medicines.");
  const id = req.nextUrl.searchParams.get("id"),
    prescription = req.nextUrl.searchParams.get("prescription");
  const { count } = id
    ? await prisma.medication.deleteMany({ where: { id, userEmail: user.email } })
    : prescription
      ? await prisma.prescription.deleteMany({ where: { id: prescription, userEmail: user.email } })
      : { count: 0 };
  return count ? Response.json({ ok: true }) : fail(404, "not_found", "That medicine no longer exists.");
}
