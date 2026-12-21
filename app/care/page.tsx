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
    <Page>
      <PageHeader title="Care" subtitle="Medicines, reminders and appointments" />
      {/* On phones the sections stack, so chips jump to each; from lg they sit side by side and all show. */}
      <nav aria-label="On this page" className="-mx-4 -mt-2 mb-4 flex gap-1.5 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:hidden">
        {sections.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="relative inline-flex h-9 flex-none items-center whitespace-nowrap rounded-full bg-surface-2 px-3.5 text-[13.5px] after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] hover:bg-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {label}
          </a>
        ))}
      </nav>

      <BrowserOnly />
      <div className="grid gap-3 sm:gap-5 lg:grid-cols-12 lg:items-start">
        <div className="grid gap-3 sm:gap-5 lg:col-span-7">
          <Medicines prescribed={care.prescribed} since={care.since} added={care.added} entered={care.entered} stock={care.stock} today={today} />
          {care.prescribed && care.earlier.length > 0 && <EarlierPrescriptions earlier={care.earlier} before={care.prescribed.date} />}
        </div>
        <div className="grid gap-3 sm:gap-5 lg:col-span-5">
          <Reminders reminders={care.reminders} />
          <Appointments appointments={care.appointments} now={now} today={today} />
        </div>
      </div>
    </Page>
  );
}
