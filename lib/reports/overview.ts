// What's coming up, and medicines the user added themselves, for Overview. Read-only, on the server.
import "server-only";
import prisma from "@/lib/prisma";

export type Upcoming = {
  kind: "Reminder" | "Appointment";
  title: string;
  detail: string;
  /** Reminders and calendar appointments are stored as instants: shown in the viewer's time zone. */
  at?: string;
  /** Care plan appointments are stored as the date and time the user typed. */
  date?: string;
  time?: string;
  sort: number;
};

/** The next reminders and appointments, soonest first. */
export async function loadUpcoming(email: string, limit = 5): Promise<Upcoming[]> {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const [reminders, appointments, visits] = await Promise.all([
    prisma.reminder.findMany({
      where: { user: { email }, isCompleted: false, reminderTime: { gte: now } },
      orderBy: { reminderTime: "asc" },
      take: limit,
    }),
    prisma.appointment.findMany({ where: { user: { email }, startTime: { gte: now } }, orderBy: { startTime: "asc" }, take: limit }),
    prisma.carePlanAppointment.findMany({ where: { userEmail: email, date: { gte: today } }, orderBy: { date: "asc" }, take: limit }),
  ]);
  const items: Upcoming[] = [
    ...reminders.map((r) => ({ kind: "Reminder" as const, title: r.title, detail: r.description ?? "", at: r.reminderTime.toISOString(), sort: r.reminderTime.getTime() })),
    ...appointments.map((a) => ({ kind: "Appointment" as const, title: a.title, detail: a.location ?? "", at: a.startTime.toISOString(), sort: a.startTime.getTime() })),
    ...visits.map((v) => ({
      kind: "Appointment" as const,
      title: [v.doctor, v.specialty].filter(Boolean).join(", "),
      detail: v.location,
      date: v.date,
      time: v.time,
      sort: Date.parse(`${v.date}T${/^\d{2}:\d{2}$/.test(v.time) ? v.time : "00:00"}:00Z`) || 0,
    })),
  ];
  return items.sort((a, b) => a.sort - b.sort).slice(0, limit);
}

/** Medicines the user added in their care plan. */
export function loadCarePlanMedicines(email: string) {
  return prisma.medication.findMany({
    where: { userEmail: email },
    select: { id: true, name: true, dosage: true, frequency: true },
    orderBy: { createdAt: "desc" },
  });
}
