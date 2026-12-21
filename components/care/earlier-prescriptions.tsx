"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatDate } from "@/lib/reports/format";
import type { PrescribedMedicine } from "@/lib/reports/medicines";
import { FoldList } from "@/components/ui/fold-list";
import { Section } from "./shared";

type Earlier = { id: string; date: string; by: string; medicines: PrescribedMedicine[] };

const doseWords = (m: PrescribedMedicine) => [m.name.trim(), m.dosage.trim()].filter(Boolean).join(" ");

/** What you were prescribed before the latest prescription, newest first. Each opens its report. */
export function EarlierPrescriptions({ earlier, before }: { earlier: Earlier[]; before: string }) {
  return (
    <Section id="earlier" title="Earlier prescriptions" description={`What you were prescribed before ${formatDate(before)}. Each opens its prescription.`}>
      <FoldList
        keep={3}
        className="mt-3"
        items={earlier.map((p) => (
          <Link
            key={p.id}
            href={`/reports/${p.id}`}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-t border-border py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[110px_minmax(0,1fr)_auto] [&:hover_.by]:underline"
          >
            <span className="text-[15px] font-medium tabular-nums max-sm:col-span-2">{formatDate(p.date)}</span>
            <span className="min-w-0">
              {p.by && <span className="by block text-[13.5px] decoration-line-strong underline-offset-[3px] sm:text-[15px] sm:font-medium">{p.by}</span>}
              <span className="block text-[13px] text-faint">{p.medicines.map(doseWords).join(", ")}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-faint max-sm:col-start-2 max-sm:row-start-2" aria-hidden />
          </Link>
        ))}
      />
    </Section>
  );
}
