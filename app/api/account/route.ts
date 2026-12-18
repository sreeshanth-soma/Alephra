// The signed-in person's whole account: what it holds (GET, for the confirm dialog) and deleting all of it (DELETE).
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { fail, sessionUser } from "@/lib/api";

export const dynamic = "force-dynamic";

/** How much the account holds. All zero when the person has signed in but never saved anything (no User row yet). */
export async function GET() {
  const user = await sessionUser();
  if (!user) return fail(401, "unauthorized", "Sign in to see your account.");
  const { email } = user;
  const owner = { user: { email } };
  const [reports, prescriptions, medicines, reminders, appointments, planAppointments, vitals, results, shareLinks] =
    await prisma.$transaction([
      prisma.medicalReport.count({ where: owner }),
      prisma.prescription.count({ where: { userEmail: email } }),
      prisma.medication.count({ where: { userEmail: email } }),
      prisma.reminder.count({ where: owner }),
      prisma.appointment.count({ where: owner }),
      prisma.carePlanAppointment.count({ where: { userEmail: email } }),
      prisma.vital.count({ where: owner }),
      prisma.lab.count({ where: owner }),
      prisma.shareLink.count({ where: owner }),
    ]);
  return Response.json({
    reports,
    prescriptions,
    medicines,
    reminders,
    appointments: appointments + planAppointments,
    vitals,
    results,
    shareLinks,
  });
}

/**
 * Delete everything Alephra stores for the signed-in person, in one transaction. The body must be { confirm: "delete" },
 * so a stray request can't do it. The tables keyed by email with no relation to User go first; everything else
 * (Google sign-in, reports with their original files, results entered by hand, vitals, reminders, appointments,
 * medicines, goals and share links) is removed with the User row by the schema's cascades.
 */
export async function DELETE(req: NextRequest) {
  const user = await sessionUser();
  if (!user) return fail(401, "unauthorized", "Sign in to delete your account.");
  const body = await req.json().catch(() => null);
  if (body?.confirm !== "delete") return fail(400, "invalid", "Type delete to confirm.");
  const { email } = user;
  await prisma.$transaction([
    prisma.prescription.deleteMany({ where: { userEmail: email } }),
    prisma.medicineData.deleteMany({ where: { userEmail: email } }),
    prisma.aiUsage.deleteMany({ where: { email } }),
    prisma.verificationToken.deleteMany({ where: { identifier: email } }),
    prisma.user.deleteMany({ where: { email } }),
  ]);
  return Response.json({ ok: true });
}
