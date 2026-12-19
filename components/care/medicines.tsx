"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AddedMedicine, EnteredPrescription, Stock } from "@/lib/care/load";
import { formatDate } from "@/lib/reports/format";
import { medicineDetail, type PrescribedMedicine, type SinceWhen } from "@/lib/reports/medicines";
import { ReminderDialog, type ReminderDefaults } from "./reminders";
import { ConfirmDelete, Empty, Field, FormDialog, Section, rowAction, todayHere, useSave } from "./shared";

const STOCK_WORDS: Record<Stock, string> = { "In Stock": "Have enough", "Low Stock": "Running low", "Out of Stock": "Run out" };

function StockSelect({ name, value }: { name: string; value?: Stock }) {
  const save = useSave();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-col items-end">
      <select
        value={value ?? ""}
        disabled={busy}
        aria-label={`How much ${name} you have at home`}
        className="h-11 rounded-md border border-input bg-background px-2 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:h-8"
        onChange={async (e) => {
          setBusy(true);
          setError(await save("/api/medicine-data", { method: "PATCH", json: { name, status: e.target.value } }));
          setBusy(false);
        }}
      >
        {!value && <option value="">At home?</option>}
        {(Object.keys(STOCK_WORDS) as Stock[]).map((s) => (
          <option key={s} value={s}>
            {STOCK_WORDS[s]}
          </option>
        ))}
      </select>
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
    <li className="flex flex-col gap-2 border-t border-border py-3 last:border-b sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className={ended ? "text-sm text-muted-foreground" : "text-sm font-medium"}>
          {name} {dosage}
        </div>
        {detail && <div className="text-[13px] text-muted-foreground">{detail}</div>}
      </div>
      {!ended && (
        <div className="flex flex-none items-center gap-4">
          <StockSelect name={name} value={stock} />
          {onRemind && (
            <button type="button" className={rowAction()} onClick={onRemind}>
              Remind me
            </button>
          )}
          {extra}
        </div>
      )}
      {ended && extra && <div className="flex flex-none items-center gap-4">{extra}</div>}
    </li>
  );
}

function Group({ heading, children }: { heading: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mt-6 first:mt-0">
      <h3 className="mb-1.5 text-[13px] font-semibold text-muted-foreground">{heading}</h3>
      {children}
    </div>
  );
}

function AddMedicine() {
  const save = useSave();
  return (
    <FormDialog
      trigger={
        <Button variant="outline" className="gap-2">
          <Plus className="h-4 w-4" aria-hidden />
          Add a medicine
        </Button>
      }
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
      title="Medicines"
      description="From your latest uploaded prescription, and any you add. Mark what you have at home so you know what to buy."
      actions={<AddMedicine />}
    >
      {nothing && (
        <Empty>
          No medicines yet. They appear here when you{" "}
          <Link href="/reports/upload" className="font-medium text-primary hover:underline">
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
              <Link href={`/reports/${prescribed!.id}`} className="text-primary hover:underline">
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
