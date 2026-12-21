"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AddedMedicine, EnteredPrescription, Stock } from "@/lib/care/load";
import { formatDate } from "@/lib/reports/format";
import { medicineDetail, type PrescribedMedicine, type SinceWhen } from "@/lib/reports/medicines";
import { ReminderDialog, type ReminderDefaults } from "./reminders";
import { cn } from "@/lib/utils";
import { AddButton, ConfirmDelete, Empty, Field, FormDialog, Section, todayHere, useSave } from "./shared";

const STOCK_WORDS: Record<Stock, string> = { "In Stock": "Have enough", "Low Stock": "Running low", "Out of Stock": "Run out" };

/** "At home: Running low", a pill holding a select. Red once it's running low or has run out. */
function StockSelect({ name, value }: { name: string; value?: Stock }) {
  const save = useSave();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const low = value === "Low Stock" || value === "Out of Stock";
  return (
    <span className="inline-flex flex-col items-start sm:items-end">
      <label
        className={cn(
          "relative inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full pl-3.5 pr-8 text-[13.5px] focus-within:ring-2 focus-within:ring-ring",
          low ? "bg-out-chip text-out-text" : "bg-surface-2",
          busy && "opacity-60",
        )}
      >
        <span className="opacity-70">At home</span>
        <select
          value={value ?? ""}
          disabled={busy}
          aria-label={`How much ${name} you have at home`}
          className="h-full cursor-pointer appearance-none bg-transparent font-medium outline-none"
          onChange={async (e) => {
            setBusy(true);
            setError(await save("/api/medicine-data", { method: "PATCH", json: { name, status: e.target.value } }));
            setBusy(false);
          }}
        >
          {!value && <option value="">Not marked</option>}
          {(Object.keys(STOCK_WORDS) as Stock[]).map((s) => (
            <option key={s} value={s}>
              {STOCK_WORDS[s]}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 h-3.5 w-3.5 opacity-60" aria-hidden />
      </label>
      {error && (
        <span role="alert" className="mt-1 text-[13px] text-flag">
          {error}
        </span>
      )}
    </span>
  );
}

function MedicineRow({
  name,
  dosage,
  detail,
  ended,
  stock,
  onRemind,
  extra,
}: {
  name: string;
  dosage: string;
  detail: string;
  ended?: boolean;
  stock?: Stock;
  onRemind?: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <li className="grid gap-2.5 border-t border-border py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
      <div className={cn("min-w-0", ended && "opacity-55")}>
        <div className="text-base font-medium tracking-[-0.01em]">
          {name} {dosage}
        </div>
        {detail && <div className="text-[13px] text-faint">{detail}</div>}
      </div>
      {(!ended || extra) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {!ended && <StockSelect name={name} value={stock} />}
          {!ended && onRemind && (
            <Button type="button" variant="outline" size="sm" onClick={onRemind}>
              Remind me
            </Button>
          )}
          {extra}
        </div>
      )}
    </li>
  );
}

function Group({ heading, children }: { heading: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <h3 className="pb-2.5 text-[13.5px] text-faint">{heading}</h3>
      {children}
    </div>
  );
}

function AddMedicine() {
  const save = useSave();
  return (
    <FormDialog
      trigger={<AddButton label="Add a medicine" />}
      title="Add a medicine"
      description="For a medicine that isn't on an uploaded prescription. It is listed under “Added by you”."
      submit="Save medicine"
      onSubmit={(form) =>
        save("/api/medicines", {
          method: "POST",
          json: {
            name: form.get("name"),
            dosage: form.get("dosage"),
            frequency: form.get("frequency"),
            startDate: form.get("startDate"),
            endDate: form.get("endDate") || undefined,
          },
        })
      }
    >
      <Field label="Medicine" htmlFor="md-name">
        <Input id="md-name" name="name" required maxLength={120} placeholder="Vitamin D3" autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Dose, optional" htmlFor="md-dosage">
          <Input id="md-dosage" name="dosage" maxLength={60} placeholder="60,000 IU" autoComplete="off" />
        </Field>
        <Field label="How often, optional" htmlFor="md-frequency">
          <Input id="md-frequency" name="frequency" maxLength={120} list="md-frequencies" placeholder="Once a week" autoComplete="off" />
          <datalist id="md-frequencies">
            {["Once a day", "Twice a day", "Three times a day", "At bedtime", "Once a week", "When needed"].map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Started" htmlFor="md-start">
          <Input id="md-start" name="startDate" type="date" required defaultValue={todayHere()} />
        </Field>
        <Field label="Until, optional" htmlFor="md-end">
          <Input id="md-end" name="endDate" type="date" />
        </Field>
      </div>
    </FormDialog>
  );
}

function addedDetail(m: AddedMedicine, today: string) {
  const parts = [m.frequency, m.times.length ? `at ${m.times.join(" and ")}` : ""];
  if (m.endDate && m.endDate < today) parts.push(`ended ${formatDate(m.endDate)}`);
  else parts.push(m.endDate ? `${formatDate(m.startDate)} until ${formatDate(m.endDate)}` : `since ${formatDate(m.startDate)}`);
  return { text: parts.filter(Boolean).join(", "), ended: !!m.endDate && m.endDate < today };
}

/** "since 5 Aug 2025. Before that, 25 mg from 25 Mar 2025". */
function sinceWords(s: SinceWhen | null) {
  if (!s) return "";
  return `, since ${formatDate(s.since)}${s.before ? `. Before that, ${s.before.dose} from ${formatDate(s.before.start)}` : ""}`;
}

export function Medicines({
  prescribed,
  since,
  added,
  entered,
  stock,
  today,
}: {
  prescribed: { id: string; date: string; by: string; medicines: PrescribedMedicine[] } | null;
  since: (SinceWhen | null)[];
  added: AddedMedicine[];
  entered: EnteredPrescription[];
  stock: Record<string, Stock>;
  today: string;
}) {
  const [remind, setRemind] = useState<ReminderDefaults | null>(null);
  const remindFor = (name: string, dosage: string, frequency: string) => () =>
    setRemind({ title: `Take ${[name, dosage].filter(Boolean).join(" ")}`, note: frequency });

  const fromPrescription = prescribed
    ? prescribed.medicines
        .map((m, i) => {
          const d = medicineDetail(m, prescribed.date, today);
          return { m, ended: d.ended, text: d.text + sinceWords(since[i] ?? null) };
        })
        .sort((a, b) => Number(a.ended) - Number(b.ended))
    : [];
  const addedRows = added.map((m) => ({ m, ...addedDetail(m, today) })).sort((a, b) => Number(a.ended) - Number(b.ended));
  const nothing = !fromPrescription.length && !added.length && !entered.length;

  return (
    <Section
      id="medicines"
      title="Medicines now"
      description="From your latest prescription, and any you add. Mark what you have at home so you know what to buy."
      actions={<AddMedicine />}
    >
      {nothing && (
        <Empty>
          No medicines yet. They appear here when you{" "}
          <Link href="/reports/upload" className="font-medium text-foreground underline decoration-line-strong underline-offset-[3px]">
            upload a prescription
          </Link>
          , or add one yourself.
        </Empty>
      )}

      {fromPrescription.length > 0 && (
        <Group
          heading={
            <>
              From the{" "}
              <Link href={`/reports/${prescribed!.id}`} className="underline decoration-line-strong underline-offset-[3px] hover:text-foreground">
                prescription of {formatDate(prescribed!.date)}
              </Link>
              {prescribed!.by && `, ${prescribed!.by}`}
            </>
          }
        >
          <ul>
            {fromPrescription.map(({ m, text, ended }, i) => (
              <MedicineRow
                key={i}
                name={m.name}
                dosage={m.dosage}
                detail={text}
                ended={ended}
                stock={stock[m.name]}
                onRemind={remindFor(m.name, m.dosage, m.frequency)}
              />
            ))}
          </ul>
        </Group>
      )}

      {addedRows.length > 0 && (
        <Group heading="Added by you">
          <ul>
            {addedRows.map(({ m, text, ended }) => (
              <MedicineRow
                key={m.id}
                name={m.name}
                dosage={m.dosage}
                detail={text}
                ended={ended}
                stock={stock[m.name]}
                onRemind={remindFor(m.name, m.dosage, m.frequency)}
                extra={
                  <ConfirmDelete
                    title={`Delete ${m.name}?`}
                    description={`${m.name} will be removed from the medicines you added.`}
                    action="Delete medicine"
                    url={`/api/medicines?id=${encodeURIComponent(m.id)}`}
                  />
                }
              />
            ))}
          </ul>
        </Group>
      )}

      {entered.map((p) => (
        <Group
          key={p.id}
          heading={
            <span className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span>
                Typed in earlier: {[p.doctor, formatDate(p.date)].filter(Boolean).join(", ")}
                {p.reason && `, for ${p.reason}`}
              </span>
              <ConfirmDelete
                title="Delete this prescription?"
                description="This prescription, typed in on the old Care page, will be removed from your account. Your uploaded reports aren't affected."
                action="Delete prescription"
                url={`/api/medicines?prescription=${encodeURIComponent(p.id)}`}
              />
            </span>
          }
        >
          <ul>
            {p.medicines.map((m, i) => (
              <MedicineRow
                key={i}
                name={m.name}
                dosage={m.dosage}
                detail={[m.frequency, m.duration].filter(Boolean).join(", ")}
                stock={stock[m.name]}
                onRemind={remindFor(m.name, m.dosage, m.frequency)}
              />
            ))}
          </ul>
        </Group>
      ))}

      {remind && <ReminderDialog key={remind.title} defaults={remind} open onOpenChange={(o) => !o && setRemind(null)} />}
    </Section>
  );
}
