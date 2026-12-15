import type { Metadata } from "next";
import Link from "next/link";
import { Upload } from "lucide-react";
import { loadResults, type TestHistory } from "@/lib/reports/results";
import { listReports } from "@/lib/reports/records";
import { loadCarePlanMedicines, loadUpcoming, type Upcoming } from "@/lib/reports/overview";
import { requireEmail } from "@/lib/reports/session";
import { formatDate, isOutOfRange, plural } from "@/lib/reports/format";
import { addDuration, isOngoing, type PrescribedMedicine } from "@/lib/reports/medicines";
import { rangeWords, seriesOf } from "@/lib/reports/series";
import { Page, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { FlagBadge } from "@/components/ui/flag-badge";
import { LocalTime } from "@/components/ui/local-time";
import { ReportRows } from "@/components/reports/report-list";
import { Sparkline } from "@/components/results/sparkline";

export const metadata: Metadata = { title: "Overview | Alephra" };
export const dynamic = "force-dynamic";

function Section({ title, link, children }: { title: string; link?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section className="mt-10 first:mt-0" aria-label={title}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {link && (
          <Link href={link.href} className="whitespace-nowrap rounded text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line-strong p-5 text-sm">
      <p className="font-semibold">{title}</p>
      <div className="mt-1 text-muted-foreground">{children}</div>
    </div>
  );
}

/** Tests whose latest result is outside the range, latest first; those last tested over a year ago apart. */
function OutOfRange({ tests, today }: { tests: TestHistory[]; today: string }) {
  const yearAgo = new Date(Date.parse(`${today}T00:00:00Z`) - 365 * 864e5).toISOString().slice(0, 10);
  const out = tests
    .map((t) => ({ t, p: t.points.at(-1)! }))
    .filter(({ p }) => isOutOfRange(p.flag))
    .sort((a, b) => b.p.date.localeCompare(a.p.date));
  const recent = out.filter(({ p }) => p.date >= yearAgo), stale = out.filter(({ p }) => p.date < yearAgo);
  if (!out.length) return <p className="rounded-lg border border-border bg-card px-[18px] py-3.5 text-sm">None of your latest results are outside the range.</p>;
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      {recent.map(({ t, p }) => (
        <Link
          key={t.slug}
          href={`/results/${t.slug}`}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-border px-[18px] py-3.5 first:border-t-0 hover:bg-accent/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:grid-cols-[minmax(120px,1fr)_minmax(150px,1.1fr)_minmax(110px,1fr)_96px] md:gap-y-0"
        >
          <span className="text-sm font-medium">{t.name}</span>
          <span className="flex items-center justify-end gap-2.5 text-sm md:justify-start">
            <b className="whitespace-nowrap font-semibold tabular-nums">
              {p.value}
              {p.unit && <span className="ml-1 font-normal text-muted-foreground">{p.unit}</span>}
            </b>
            <FlagBadge flag={p.flag} />
          </span>
          <span className="text-[13px] text-muted-foreground">
            {p.refRange && (
              <>
                {/\d/.test(p.refRange) ? `Range ${rangeWords(p.refRange)}` : `Expected: ${p.refRange}`}
                <br />
              </>
            )}
            {formatDate(p.date)}
          </span>
          <span className="justify-self-end md:justify-self-start">
            <Sparkline series={seriesOf(t.points)} />
          </span>
        </Link>
      ))}
      {stale.length > 0 && (
        <p className="border-t border-border px-[18px] py-3 text-[13px] text-muted-foreground first:border-t-0">
          Outside the range when last tested, over a year ago:{" "}
          {stale.map(({ t, p }, i) => (
            <span key={t.slug}>
              {i > 0 && "; "}
              <Link href={`/results/${t.slug}`} className="font-medium text-foreground hover:underline">
                {t.name}
              </Link>{" "}
              {p.value}
              {p.unit && ` ${p.unit}`} on {formatDate(p.date)}
            </span>
          ))}
          .
        </p>
      )}
    </div>
  );
}

function medicineDetail(m: PrescribedMedicine, prescribed: string, today: string) {
  const end = isOngoing(m.duration) ? null : addDuration(prescribed, m.duration);
  const how = m.frequency || "";
  if (!end) return { text: [how, isOngoing(m.duration) ? "ongoing" : ""].filter(Boolean).join(", "), ended: false };
  if (end < today) return { text: [how, `${m.duration.toLowerCase()} course, ended ${formatDate(end)}`].filter(Boolean).join(", "), ended: true };
  return { text: [how, `until ${formatDate(end)}`].filter(Boolean).join(", "), ended: false };
}

function UpcomingRow({ u }: { u: Upcoming }) {
  return (
    <li className="border-t border-border py-[11px] last:border-b">
      <div className="text-sm font-medium">{u.title}</div>
      <div className="text-[13px] text-muted-foreground">
        {u.kind}
        {", "}
        {u.at ? <LocalTime iso={u.at} /> : `${formatDate(u.date!)}${u.time ? `, ${u.time}` : ""}`}
        {u.detail && `. ${u.detail}`}
      </div>
    </li>
  );
}

export default async function Overview() {
  const email = await requireEmail("/dashboard");
  const [{ tests, latestPrescription: rx }, reports, upcoming, carePlanMeds] = await Promise.all([
    loadResults(email),
    listReports(email),
    loadUpcoming(email),
    loadCarePlanMedicines(email),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const meds = rx ? rx.medicines.map((m) => ({ m, ...medicineDetail(m, rx.date, today) })).sort((a, b) => Number(a.ended) - Number(b.ended)) : [];

  return (
    <Page className="max-w-[1180px]">
      <PageHeader
        title="Overview"
        description={
          reports.length
            ? `${plural(reports.length, "report")} from ${formatDate(reports.at(-1)!.date)} to ${formatDate(reports[0].date)}`
            : "Your reports, results and medicines, in one place."
        }
        actions={
          <Button asChild className="gap-2">
            <Link href="/reports/upload">
              <Upload className="h-4 w-4" aria-hidden />
              Upload a report
            </Link>
          </Button>
        }
      />
      <div className="grid items-start gap-10 xl:grid-cols-[minmax(0,1fr)_300px] xl:gap-11">
        <div>
          {reports.length ? (
            <>
              {tests.length > 0 && (
                <Section title="Outside the range in your latest results" link={{ href: "/results", label: "All results" }}>
                  <OutOfRange tests={tests} today={today} />
                </Section>
              )}
              <Section title="Latest reports" link={{ href: "/reports", label: `All ${plural(reports.length, "report")}` }}>
                <ReportRows reports={reports.slice(0, 5)} />
              </Section>
            </>
          ) : (
            <Empty title="Upload your first report">
              <p>Alephra reads each result with the range the lab printed, so you can see what is outside it and how it changes from report to report.</p>
              <Button asChild className="mt-4 gap-2">
                <Link href="/reports/upload">
                  <Upload className="h-4 w-4" aria-hidden />
                  Upload a report
                </Link>
              </Button>
            </Empty>
          )}
        </div>

        <aside>
          <Section title="Medicines">
            {meds.length || carePlanMeds.length ? (
              <>
                {meds.length > 0 && (
                  <>
                    <ul>
                      {meds.map(({ m, text }, i) => (
                        <li key={i} className="border-t border-border py-[11px] last:border-b">
                          <div className="text-sm font-medium">
                            {m.name} {m.dosage}
                          </div>
                          {text && <div className="text-[13px] text-muted-foreground">{text}</div>}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2.5 text-[13px] text-muted-foreground">
                      From the{" "}
                      <Link href={`/reports/${rx!.id}`} className="underline-offset-2 hover:text-foreground hover:underline">
                        prescription of {formatDate(rx!.date)}
                      </Link>
                      {rx!.by && `, ${rx!.by}`}.
                    </p>
                  </>
                )}
                {carePlanMeds.length > 0 && (
                  <>
                    <h3 className="mb-1.5 mt-5 text-[13px] font-semibold text-muted-foreground">Added in your care plan</h3>
                    <ul>
                      {carePlanMeds.map((m) => (
                        <li key={m.id} className="border-t border-border py-[11px] last:border-b">
                          <div className="text-sm font-medium">
                            {m.name} {m.dosage}
                          </div>
                          {m.frequency && <div className="text-[13px] text-muted-foreground">{m.frequency}</div>}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            ) : (
              <Empty title="No medicines yet">
                <p>They appear here when you upload a prescription.</p>
              </Empty>
            )}
          </Section>

          <Section title="Reminders and appointments" link={upcoming.length ? { href: "/care", label: "Care" } : undefined}>
            {upcoming.length ? (
              <ul>
                {upcoming.map((u, i) => (
                  <UpcomingRow key={i} u={u} />
                ))}
              </ul>
            ) : (
              <Empty title="Nothing scheduled">
                <p>Add a reminder for a medicine or a test, or an upcoming appointment.</p>
                <Button asChild variant="outline" className="mt-3.5">
                  <Link href="/care">Add a reminder</Link>
                </Button>
              </Empty>
            )}
          </Section>
        </aside>
      </div>
    </Page>
  );
}
