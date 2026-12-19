"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatDate } from "@/lib/reports/format";
import type { PrescribedMedicine } from "@/lib/reports/medicines";
import { Button } from "@/components/ui/button";
import { Section } from "./shared";

type Earlier = { id: string; date: string; by: string; medicines: PrescribedMedicine[] };

const FOLDED = 3;
const doseWords = (m: PrescribedMedicine) => [m.name.trim(), m.dosage.trim()].filter(Boolean).join(" ");

/** What you were prescribed before the latest prescription, newest first. Each opens its report. */
export function EarlierPrescriptions({ earlier, before }: { earlier: Earlier[]; before: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? earlier : earlier.slice(0, FOLDED);
  return (
    <Section id="earlier" title="Earlier prescriptions" description={`What you were prescribed before ${formatDate(before)}. Each opens its prescription.`}>
      <ul>
        {shown.map((p) => (
          <li key={p.id} className="border-t border-border last:border-b">
            <Link
              href={`/reports/${p.id}`}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 py-3 hover:bg-surface-2/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[110px_1fr_auto]"
            >
              <span className="text-sm font-medium tabular-nums max-sm:col-span-2">{formatDate(p.date)}</span>
              <span className="min-w-0">
                {p.by && <span className="block text-sm max-sm:text-[13.5px] sm:font-medium">{p.by}</span>}
                <span className="block text-[13px] text-muted-foreground">{p.medicines.map(doseWords).join(", ")}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-faint max-sm:row-start-2 max-sm:col-start-2" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {earlier.length > FOLDED && (
        <Button type="button" variant="outline" size="sm" className="mt-3" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${earlier.length}`}
        </Button>
      )}
    </Section>
  );
}
