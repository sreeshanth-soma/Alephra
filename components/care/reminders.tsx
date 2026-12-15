"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LocalTime } from "@/components/ui/local-time";
import { generateGoogleCalendarLink } from "@/lib/calendar-utils";
import type { CareReminder } from "@/lib/care/load";
import { plural } from "@/lib/reports/format";
import { ConfirmDelete, Empty, Field, FormDialog, Section, instantFrom, rowAction, todayHere, useSave } from "./shared";

export type ReminderDefaults = {
  title?: string;
  note?: string;
  date?: string;
  time?: string;
};

/** The add-a-reminder form. Opened from Reminders, from a medicine, or from a reminder saved only in this browser. */
export function ReminderDialog({
  trigger,
  defaults = {},
  open,
  onOpenChange,
  onSaved,
}: {
  trigger?: React.ReactNode;
  defaults?: ReminderDefaults;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSaved?: () => void;
}) {
  const save = useSave();
  return (
    <FormDialog
      trigger={trigger}
      open={open}
      onOpenChange={onOpenChange}
      title="Add a reminder"
      description="Saved to your account. Alephra doesn't send notifications: add it to Google Calendar afterwards to be reminded."
      submit="Save reminder"
      onSubmit={async (form) => {
        const message = await save("/api/reminders", {
          method: "POST",
          json: {
            title: form.get("title"),
            note: form.get("note"),
            at: instantFrom(String(form.get("date")), String(form.get("time"))),
          },
        });
        if (!message) onSaved?.();
        return message;
      }}
    >
      <Field label="Remind me to" htmlFor="rm-title">
        <Input
          id="rm-title"
          name="title"
          required
          maxLength={200}
          defaultValue={defaults.title}
          placeholder="Take metformin 500 mg"
          autoComplete="off"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" htmlFor="rm-date">
          <Input id="rm-date" name="date" type="date" required defaultValue={defaults.date ?? todayHere()} />
        </Field>
        <Field label="Time" htmlFor="rm-time">
          <Input id="rm-time" name="time" type="time" required defaultValue={defaults.time} />
        </Field>
      </div>
      <Field label="Note, optional" htmlFor="rm-note">
        <Input id="rm-note" name="note" maxLength={500} defaultValue={defaults.note} placeholder="After breakfast" autoComplete="off" />
      </Field>
    </FormDialog>
  );
}

function calendarLink(r: CareReminder) {
  const start = new Date(r.at);
  return generateGoogleCalendarLink({
    title: r.title,
    description: r.note || undefined,
    startTime: start,
    endTime: new Date(start.getTime() + 15 * 60_000),
  });
}

function ReminderRow({ r }: { r: CareReminder }) {
  const save = useSave();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <li className="flex items-start gap-3 border-t border-border py-3 last:border-b">
      <input
        type="checkbox"
        checked={r.done}
        disabled={busy}
        aria-label={r.done ? `Mark "${r.title}" as not done` : `Mark "${r.title}" as done`}
        className="mt-0.5 h-5 w-5 flex-none accent-primary"
        onChange={async (e) => {
          setBusy(true);
          setError(
            await save("/api/reminders", {
              method: "PATCH",
              json: { id: r.id, done: e.target.checked },
            }),
          );
          setBusy(false);
        }}
      />
      <div className="min-w-0 flex-1 sm:flex sm:items-start sm:gap-4">
        <div className="min-w-0 flex-1">
          <div className={r.done ? "text-sm text-muted-foreground line-through" : "text-sm font-medium"}>{r.title}</div>
          <div className="text-[13px] text-muted-foreground">
            <LocalTime iso={r.at} />
            {r.note && `. ${r.note}`}
          </div>
          {error && (
            <p role="alert" className="mt-1 text-[13px] text-flag">
              {error}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-x-5 sm:flex-none">
          {!r.done && (
            <a href={calendarLink(r)} target="_blank" rel="noopener noreferrer" className={rowAction()}>
              Add to Google Calendar
            </a>
          )}
          <ConfirmDelete
            title="Delete this reminder?"
            description={`“${r.title}” will be removed from your account.`}
            action="Delete reminder"
            url={`/api/reminders?id=${encodeURIComponent(r.id)}`}
          />
        </div>
      </div>
    </li>
  );
}

export function Reminders({ reminders }: { reminders: CareReminder[] }) {
  const open = reminders.filter((r) => !r.done);
  const done = reminders.filter((r) => r.done).reverse();

  return (
    <Section
      id="reminders"
      title="Reminders"
      description="For a medicine, a test or anything else. To be notified, add a reminder to Google Calendar."
      actions={
        <ReminderDialog
          trigger={
            <Button variant="outline" className="gap-2">
              <Plus className="h-4 w-4" aria-hidden />
              Add a reminder
            </Button>
          }
        />
      }
    >
      {open.length ? (
        <ul>
          {open.map((r) => (
            <ReminderRow key={r.id} r={r} />
          ))}
        </ul>
      ) : (
        <Empty>{done.length ? "Every reminder is done." : "No reminders yet."}</Empty>
      )}
      {done.length > 0 && (
        <details className="group mt-4">
          <summary className="inline-flex min-h-11 cursor-pointer items-center rounded text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0">
            {plural(done.length, "done reminder")}
          </summary>
          <ul className="mt-2">
            {done.map((r) => (
              <ReminderRow key={r.id} r={r} />
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}
