// Everything the Care page shows, read on the server for the signed-in user.
import "server-only";
import prisma from "@/lib/prisma";
import { loadResults } from "@/lib/reports/results";
import type { PrescribedMedicine } from "@/lib/reports/medicines";

/** Stock statuses as stored by the old medicine cabinet, kept so earlier choices still show. */
export const STOCK = ["In Stock", "Low Stock", "Out of Stock"] as const;
export type Stock = (typeof STOCK)[number];

export type AddedMedicine = {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  times: string[];
  startDate: string;
  endDate: string | null;
};
/** A prescription typed in by hand on the old Care page. New ones can't be added; these stay until deleted. */
export type EnteredPrescription = { id: string; doctor: string; reason: string; date: string; medicines: PrescribedMedicine[] };
export type CareReminder = { id: string; title: string; note: string; at: string; done: boolean };
export type CareAppointment = {
  id: string;
  /** "visit" rows came from the old care plan, which stored the date and time as typed. */
  kind: "appointment" | "visit";
  title: string;
  place: string;
  notes: string;
  at?: string;
  date?: string;
  time?: string;
  sort: number;
};
export type CareVital = {
  id: string;
  date: string;
  heartRate: number;
  spo2: number;
  systolic: number | null;
  diastolic: number | null;
  weight: number | null;
  temperature: number | null;
};

const day = (d: Date) => d.toISOString().slice(0, 10);

function parseJson<T>(text: string | null | undefined, fallback: T): T {
  try {
    return text ? (JSON.parse(text) as T) : fallback;
  } catch {
    return fallback;
  }
}

const asText = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function loadCare(email: string) {
  const [{ latestPrescription }, added, entered, medicineData, reminders, appointments, visits, vitals] = await Promise.all([
    loadResults(email),
    prisma.medication.findMany({ where: { userEmail: email }, orderBy: { createdAt: "desc" } }),
    prisma.prescription.findMany({ where: { userEmail: email }, orderBy: { prescriptionDate: "desc" } }),
    prisma.medicineData.findUnique({ where: { userEmail: email }, select: { stock: true } }),
    prisma.reminder.findMany({ where: { user: { email } }, orderBy: { reminderTime: "asc" } }),
    prisma.appointment.findMany({ where: { user: { email } }, orderBy: { startTime: "asc" } }),
    prisma.carePlanAppointment.findMany({ where: { userEmail: email } }),
    prisma.vital.findMany({ where: { user: { email } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
  ]);

  const stockByName: Record<string, Stock> = {};
  for (const [name, v] of Object.entries(parseJson<Record<string, { status?: string }>>(medicineData?.stock, {}))) {
    if (STOCK.includes(v?.status as Stock)) stockByName[name] = v.status as Stock;
  }

  return {
    prescribed: latestPrescription,
    added: added.map((m): AddedMedicine => ({
      id: m.id,
      name: m.name,
      dosage: m.dosage,
      frequency: m.frequency,
      times: parseJson<unknown[]>(m.time, []).filter((t): t is string => typeof t === "string" && t.trim() !== ""),
      startDate: m.startDate,
      endDate: m.endDate || null,
    })),
    entered: entered.map((p): EnteredPrescription => ({
      id: p.id,
      doctor: p.doctorName,
      reason: p.reason,
      date: day(p.prescriptionDate),
      medicines: parseJson<Record<string, unknown>[]>(p.medicines, [])
        .map((m) => ({ name: asText(m.name), dosage: asText(m.dosage), frequency: asText(m.frequency), duration: asText(m.duration) }))
        .filter((m) => m.name),
    })),
    stock: stockByName,
    reminders: reminders.map((r): CareReminder => ({
      id: r.id,
      title: r.title,
      note: r.description ?? "",
      at: r.reminderTime.toISOString(),
      done: r.isCompleted,
    })),
    appointments: [
      ...appointments.map((a): CareAppointment => ({
        id: a.id,
        kind: "appointment",
        title: a.title,
        place: a.location ?? "",
        notes: a.description ?? "",
        at: a.startTime.toISOString(),
        sort: a.startTime.getTime(),
      })),
      ...visits.map((v): CareAppointment => ({
        id: v.id,
        kind: "visit",
        title: [v.doctor, v.specialty].filter(Boolean).join(", "),
        place: v.location,
        notes: v.notes ?? "",
        date: v.date,
        time: v.time,
        sort: Date.parse(`${v.date}T${/^\d{2}:\d{2}$/.test(v.time) ? v.time : "00:00"}:00Z`) || 0,
      })),
    ].sort((a, b) => a.sort - b.sort),
    vitals: vitals.map((v): CareVital => ({
      id: v.id,
      date: day(v.date),
      heartRate: v.heartRate,
      spo2: v.spo2,
      systolic: v.bpSystolic,
      diastolic: v.bpDiastolic,
      weight: v.weight,
      temperature: v.temperature,
    })),
  };
}

export type CareData = Awaited<ReturnType<typeof loadCare>>;
