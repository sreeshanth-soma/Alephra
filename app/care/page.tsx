import type { Metadata } from "next";
import { loadCare } from "@/lib/care/load";
import { requireEmail } from "@/lib/reports/session";
import { Page, PageHeader } from "@/components/ui/page-header";
import { Appointments } from "@/components/care/appointments";
import { BrowserOnly } from "@/components/care/browser-only";
import { Medicines } from "@/components/care/medicines";
import { Reminders } from "@/components/care/reminders";
import { Vitals } from "@/components/care/vitals";

export const metadata: Metadata = { title: "Care | Alephra" };
export const dynamic = "force-dynamic";

const SECTIONS = [
  ["medicines", "Medicines"],
  ["reminders", "Reminders"],
  ["appointments", "Appointments"],
  ["vitals", "Vitals"],
] as const;

export default async function CarePage() {
  const email = await requireEmail("/care");
  const care = await loadCare(email);
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);

  return (
    <Page className="max-w-[920px]">
      <PageHeader title="Care" description="Your medicines, reminders, appointments and vitals." />
      <nav aria-label="On this page" className="-mt-2 mb-8 flex flex-wrap gap-x-5 sm:-mt-4">
        {SECTIONS.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="inline-flex min-h-11 items-center rounded text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0"
          >
            {label}
          </a>
        ))}
      </nav>

      <BrowserOnly />
      <Medicines prescribed={care.prescribed} added={care.added} entered={care.entered} stock={care.stock} today={today} />
      <Reminders reminders={care.reminders} />
      <Appointments appointments={care.appointments} now={now} today={today} />
      <Vitals vitals={care.vitals} />
    </Page>
  );
}
