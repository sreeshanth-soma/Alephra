"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LocalTime } from "@/components/ui/local-time";
import { generateGoogleCalendarLink } from "@/lib/calendar-utils";
import type { CareAppointment } from "@/lib/care/load";
import { formatDate, plural } from "@/lib/reports/format";
import { ConfirmDelete, Empty, Field, FormDialog, Section, instantFrom, rowAction, todayHere, useSave } from "./shared";

export type AppointmentDefaults = {
  title?: string;
  date?: string;
  time?: string;
};

export function AppointmentDialog({
  trigger,
  defaults = {},
  open,
  onOpenChange,
  onSaved,
}: {
  trigger?: React.ReactNode;
  defaults?: AppointmentDefaults;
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
      title="Add an appointment"
      description="Saved to your account and shown on Overview until the day has passed."
      submit="Save appointment"
      onSubmit={async (form) => {
        const message = await save("/api/appointments", {
          method: "POST",
          json: {
            title: form.get("title"),
            place: form.get("place"),
            notes: form.get("notes"),
            at: instantFrom(String(form.get("date")), String(form.get("time"))),
          },
        });
        if (!message) onSaved?.();
        return message;
      }}
    >
      <Field label="With" htmlFor="ap-title">
        <Input
          id="ap-title"
          name="title"
          required
          maxLength={200}
          defaultValue={defaults.title}
          placeholder="Dr. Rao, nephrology"
          autoComplete="off"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" htmlFor="ap-date">
          <Input id="ap-date" name="date" type="date" required defaultValue={defaults.date ?? todayHere()} />
        </Field>
        <Field label="Time" htmlFor="ap-time">
          <Input id="ap-time" name="time" type="time" required defaultValue={defaults.time} />
        </Field>
      </div>
      <Field label="Place, optional" htmlFor="ap-place">
        <Input id="ap-place" name="place" maxLength={200} placeholder="Apollo Hospital, Jubilee Hills" autoComplete="off" />
      </Field>
      <Field label="Notes, optional" htmlFor="ap-notes">
        <Input id="ap-notes" name="notes" maxLength={1000} placeholder="Bring the last two kidney function reports" autoComplete="off" />
      </Field>
    </FormDialog>
  );
}

/** Google Calendar's "add event" link. Care plan visits were stored as the date and time typed, so they go as floating times. */
function calendarHref(a: CareAppointment, details: string): string | null {
  if (a.at) {
    const start = new Date(a.at);
    return generateGoogleCalendarLink({
      title: a.title,
      description: details || undefined,
      startTime: start,
      endTime: new Date(start.getTime() + 30 * 60_000),
    });
  }
  const [y, m, d] = (a.date ?? "").split("-").map(Number);
  const [h, min] = /^\d{2}:\d{2}$/.test(a.time ?? "") ? a.time!.split(":").map(Number) : [9, 0];
  if (!y || !m || !d) return null;
  const floating = (plus: number) => new Date(Date.UTC(y, m - 1, d, h, min + plus)).toISOString().replace(/[-:]/g, "").slice(0, 15);
  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", a.title);
  url.searchParams.set("dates", `${floating(0)}/${floating(30)}`);
  if (details) url.searchParams.set("details", details);
  return url.toString();
}

function AppointmentRow({ a, past }: { a: CareAppointment; past: boolean }) {
  const details = [a.place, a.notes].filter(Boolean).join(". ");
  const href = past ? null : calendarHref(a, details);
  return (
    <li className="border-t border-border py-3 last:border-b sm:flex sm:items-start sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className={past ? "text-sm text-muted-foreground" : "text-sm font-medium"}>{a.title}</div>
        <div className="text-[13px] text-muted-foreground">
          {a.at ? <LocalTime iso={a.at} /> : `${formatDate(a.date!)}${a.time ? `, ${a.time}` : ""}`}
          {details && `. ${details}`}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-5 sm:flex-none">
        {href && (
          <a href={href} target="_blank" rel="noopener noreferrer" className={rowAction()}>
            Add to Google Calendar
          </a>
        )}
        <ConfirmDelete
          title="Delete this appointment?"
          description={`Your appointment with ${a.title} will be removed from your account.`}
          action="Delete appointment"
          url={`/api/appointments?id=${encodeURIComponent(a.id)}${a.kind === "visit" ? "&kind=visit" : ""}`}
        />
      </div>
    </li>
  );
}

export function Appointments({ appointments, now, today }: { appointments: CareAppointment[]; now: number; today: string }) {
  // Visits typed as a date stay upcoming for the whole day; timed appointments until they start.
  const isPast = (a: CareAppointment) => (a.at ? Date.parse(a.at) < now : (a.date ?? "") < today);
  const upcoming = appointments.filter((a) => !isPast(a));
  const past = appointments.filter(isPast).reverse();

  return (
    <Section
      id="appointments"
      title="Appointments"
      actions={
        <AppointmentDialog
          trigger={
            <Button variant="outline" className="gap-2">
              <Plus className="h-4 w-4" aria-hidden />
              Add an appointment
            </Button>
          }
        />
      }
    >
      {upcoming.length ? (
        <ul>
          {upcoming.map((a) => (
            <AppointmentRow key={a.id} a={a} past={false} />
          ))}
        </ul>
      ) : (
        <Empty>No upcoming appointments.</Empty>
      )}
      {past.length > 0 && (
        <details className="mt-4">
          <summary className="inline-flex min-h-11 cursor-pointer items-center rounded text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0">
            {plural(past.length, "past appointment")}
          </summary>
          <ul className="mt-2">
            {past.map((a) => (
              <AppointmentRow key={a.id} a={a} past />
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}
