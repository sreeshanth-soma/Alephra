// What Home reads besides results: what's due soon, and the vitals you measured. Read-only, on the server.
import "server-only";
import prisma from "@/lib/prisma";
import { STOCK, type CareVital, type Stock } from "@/lib/care/load";
import { formatDate } from "./format";
import { medicineDetail } from "./medicines";
import type { Prescription } from "./results";

/** Reminders show this many days ahead, appointments twice as many. */
const REMINDER_DAYS = 7;
const APPOINTMENT_DAYS = 14;

export type DueItem = {
  kind: "Medicine" | "Reminder" | "Appointment";
  title: string;
  detail: string;
  /** Medicines: how much is left, as marked on Care. */
  stock?: Exclude<Stock, "In Stock">;
  /** Reminders and calendar appointments are stored as instants: shown in the viewer's time zone. */
  at?: string;
  /** Care plan appointments are stored as the date and time the user typed. */
  date?: string;
  time?: string;
  sort: number;
};

const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 864e5);

function parseJson<T>(text: string | null | undefined, fallback: T): T {
  try {
    return text ? (JSON.parse(text) as T) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Medicines marked running low or run out on Care, reminders in the next 7 days and appointments in the next 14.
 * Medicines count only while Care still lists them: on the latest prescription and not finished, or added by hand
 * and not ended.
 */
export async function loadDueSoon(email: string) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const [stockRow, added, reminders, appointments, visits] = await Promise.all([
    prisma.medicineData.findUnique({ where: { userEmail: email }, select: { stock: true } }),
    prisma.medication.findMany({ where: { userEmail: email }, select: { name: true, dosage: true, endDate: true } }),
    prisma.reminder.findMany({
      where: { user: { email }, isCompleted: false, reminderTime: { gte: now, lte: addDays(now, REMINDER_DAYS) } },
      orderBy: { reminderTime: "asc" },
    }),
    prisma.appointment.findMany({ where: { user: { email }, startTime: { gte: now, lte: addDays(now, APPOINTMENT_DAYS) } }, orderBy: { startTime: "asc" } }),
    prisma.carePlanAppointment.findMany({
      where: { userEmail: email, date: { gte: today, lte: addDays(now, APPOINTMENT_DAYS).toISOString().slice(0, 10) } },
      orderBy: { date: "asc" },
    }),
  ]);
  // The medicines Care lists depend on the latest prescription, which Home reads at the same time as this.
  return (prescription: Prescription | null): DueItem[] => {
    const stock = new Map<string, Stock>();
    for (const [name, v] of Object.entries(parseJson<Record<string, { status?: string }>>(stockRow?.stock, {})))
      if (STOCK.includes(v?.status as Stock)) stock.set(name, v.status as Stock);

    const listed = [
      ...(prescription?.medicines ?? [])
        .filter((m) => !medicineDetail(m, prescription!.date, today).ended)
        .map((m) => ({ name: m.name, dose: m.dosage, detail: `Medicine, from the ${formatDate(prescription!.date)} prescription` })),
      ...added.filter((m) => !m.endDate || m.endDate >= today).map((m) => ({ name: m.name, dose: m.dosage, detail: "Medicine you added" })),
    ];
    const medicines = listed.flatMap((m): DueItem[] => {
      const s = stock.get(m.name);
      return s === "Low Stock" || s === "Out of Stock" ? [{ kind: "Medicine", title: [m.name, m.dose].filter(Boolean).join(" "), detail: m.detail, stock: s, sort: 0 }] : [];
    });

    return [
      ...medicines,
      ...[
        ...reminders.map((r): DueItem => ({ kind: "Reminder", title: r.title, detail: r.description ?? "", at: r.reminderTime.toISOString(), sort: r.reminderTime.getTime() })),
        ...appointments.map((a): DueItem => ({ kind: "Appointment", title: a.title, detail: a.location ?? "", at: a.startTime.toISOString(), sort: a.startTime.getTime() })),
        ...visits.map(
          (v): DueItem => ({
            kind: "Appointment",
            title: [v.doctor, v.specialty].filter(Boolean).join(", "),
            detail: v.location,
            date: v.date,
            time: v.time,
            sort: Date.parse(`${v.date}T${/^\d{2}:\d{2}$/.test(v.time) ? v.time : "00:00"}:00Z`) || 0,
          }),
        ),
      ].sort((a, b) => a.sort - b.sort),
    ];
  };
}

/** Every vitals entry, oldest first. */
export async function loadVitals(email: string): Promise<CareVital[]> {
  const rows = await prisma.vital.findMany({ where: { user: { email } }, orderBy: [{ date: "asc" }, { createdAt: "asc" }] });
  return rows.map((v) => ({
    id: v.id,
    date: v.date.toISOString().slice(0, 10),
    heartRate: v.heartRate,
    spo2: v.spo2,
    systolic: v.bpSystolic,
    diastolic: v.bpDiastolic,
    weight: v.weight,
    temperature: v.temperature,
  }));
}
