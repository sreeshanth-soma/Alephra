import type { Metadata } from "next";
import { loadCare } from "@/lib/care/load";
import { requireEmail } from "@/lib/reports/session";
import { Page, PageHeader } from "@/components/ui/page-header";
import { Appointments } from "@/components/care/appointments";
import { BrowserOnly } from "@/components/care/browser-only";
import { EarlierPrescriptions } from "@/components/care/earlier-prescriptions";
import { Medicines } from "@/components/care/medicines";
import { Reminders } from "@/components/care/reminders";

export const metadata: Metadata = { title: "Care | Alephra" };
export const dynamic = "force-dynamic";


export default async function CarePage() {
  const email = await requireEmail("/care");
  const care = await loadCare(email);
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  const sections = [
    ["medicines", "Medicines"],
    ...(care.earlier.length ? [["earlier", "Earlier prescriptions"]] : []),
    ["reminders", "Reminders"],
    ["appointments", "Appointments"],
  ];

  return (
    <Page className="max-w-[920px]">
      <PageHeader title="Care" description="Your medicines, reminders and appointments. Vitals are on Home, under Measured by you." />
      <nav aria-label="On this page" className="-mt-2 mb-8 flex flex-wrap gap-x-5 sm:-mt-4">
        {sections.map(([id, label]) => (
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
      <Medicines prescribed={care.prescribed} since={care.since} added={care.added} entered={care.entered} stock={care.stock} today={today} />
      {care.prescribed && care.earlier.length > 0 && <EarlierPrescriptions earlier={care.earlier} before={care.prescribed.date} />}
      <Reminders reminders={care.reminders} />
      <Appointments appointments={care.appointments} now={now} today={today} />
    </Page>
  );
}
