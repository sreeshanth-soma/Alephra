import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { getReport, type ReportDetail, type ReportTest } from "@/lib/reports/records";
import { loadResults } from "@/lib/reports/results";
import { prescriptionChanges, type PrescriptionChanges } from "@/lib/reports/medicines";
import { requireEmail } from "@/lib/reports/session";
import { testKey } from "@/lib/ai/standard-tests";
import { flagWord, formatBytes, formatDate, isNumeric, isOutOfRange, plural, resultSlug } from "@/lib/reports/format";
import { Page, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { InWord, OutChip } from "@/components/ui/status";
import { bySection, PanelTile } from "@/components/reports/lab-rows";
import { DeleteReport, DownloadJson, ShareReport } from "@/components/reports/report-actions";
import { ReadNow } from "@/components/reports/read-now";

export const metadata: Metadata = { title: "Report | Alephra" };
export const dynamic = "force-dynamic";

/** The grey second line of the title: where and when. */
function subtitle(r: ReportDetail) {
  if (!r.read || !r.dateIsPrinted) return [r.facility, `${r.facility ? "saved" : "Saved"} ${formatDate(r.date)}`].filter(Boolean).join(", ");
  return [r.facility, formatDate(r.date)].filter(Boolean).join(", ");
}

/** Old reports' text was written as Markdown; shown as plain text without the markup characters. */
const plainText = (text: string) => text.replace(/\*\*|__/g, "").replace(/^#{1,6}\s*/gm, "").trim();

function Tile({ id, title, aside, children }: { id?: string; title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-label={title} className="tile scroll-mt-24 p-5 sm:px-[26px] sm:py-6 lg:col-span-12">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg tracking-[-0.02em]">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** "3 of 20 results are outside range", for a report saved without a summary. */
function countSentence(r: ReportDetail) {
  const ranged = r.inRange + r.outOfRange;
  if (!r.outOfRange) return `All ${plural(ranged, "result")} with a printed range are in range.`;
  return `${r.outOfRange} of ${plural(ranged, "result")} with a printed range ${r.outOfRange === 1 ? "is" : "are"} outside range.`;
}

function SummaryTile({ r, wide }: { r: ReportDetail; wide: boolean }) {
  const out = r.tests.filter((t) => isOutOfRange(t.flag));
  return (
    <section id="summary" aria-label="Summary" className={`tile scroll-mt-24 p-5 sm:px-8 sm:py-7 ${wide ? "lg:col-span-12" : "lg:col-span-7"}`}>
      <h2 className="text-[15px] text-muted-foreground">Summary</h2>
      <p className="mb-5 mt-3 max-w-[640px] text-[17px] leading-[1.45] tracking-[-0.015em] sm:text-[21px]">{r.summary || countSentence(r)}</p>
      {out.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Results outside range">
          {out.map((t, i) => (
            <li key={i}>
              <Link
                href={`/results/${resultSlug(testKey(t))}`}
                className="inline-flex min-h-9 flex-wrap items-center gap-x-1.5 rounded-full bg-out-chip px-3.5 py-1.5 text-[13.5px] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="font-medium text-out-text">{t.name}</span>
                <span className="tabular-nums">
                  {t.value}
                  {t.unit ? ` ${t.unit}` : ""}
                </span>
                <span className="text-out-text">{flagWord(t.flag)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-[13px] text-faint">Written by Alephra from this report. Your doctor can tell you what these results mean for you.</p>
    </section>
  );
}

type Change = { test: ReportTest; kind: "newly" | "still" | "first" | "back" };

const known = (flag: string) => flag === "normal" || isOutOfRange(flag);

/**
 * Each result against the same test's latest earlier result: back in range, newly outside it, still outside it, and
 * results outside range with nothing earlier to compare. Null when no result here was tested before.
 */
function comparison(tests: ReportTest[]) {
  const compared = tests.filter((t) => t.previous && known(t.flag) && known(t.previous.flag));
  if (!compared.length) return null;
  const of = (kind: Change["kind"], list: ReportTest[]) => list.map((test): Change => ({ test, kind }));
  const back = compared.filter((t) => t.flag === "normal" && isOutOfRange(t.previous!.flag));
  const newly = compared.filter((t) => isOutOfRange(t.flag) && t.previous!.flag === "normal");
  const still = compared.filter((t) => isOutOfRange(t.flag) && isOutOfRange(t.previous!.flag));
  const first = tests.filter((t) => isOutOfRange(t.flag) && !t.previous);
  return { compared: compared.length, back, newly, still, rows: [...of("newly", newly), ...of("still", still), ...of("first", first), ...of("back", back)] };
}

const none = (n: number) => (n ? String(n) : "none");

function comparedSentence(c: NonNullable<ReturnType<typeof comparison>>) {
  if (!c.rows.length)
    return c.compared === 1
      ? "The one result tested before is in range, as it was last time."
      : `All ${c.compared} results tested before are in range, as they were last time.`;
  const first = `${none(c.back.length).replace(/^n/, "N")} came back into range, and ${none(c.newly.length)} newly went outside it.`;
  if (!c.still.length) return first;
  const only = c.rows.length === c.still.length;
  const still = only
    ? c.still.length === 1 ? "This one was outside range last time too." : `These ${c.still.length} were outside range last time too.`
    : `${c.still.length} ${c.still.length === 1 ? "was" : "were"} outside range last time too.`;
  return `${first} ${still}`;
}

const sameUnit = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** "Up from 1.38 on 21 Jul 2026", "Also 1+ on 21 Jul 2026", or the earlier value when the units differ. */
function moved(t: ReportTest) {
  const p = t.previous;
  if (!p) return "No earlier result";
  const on = `on ${formatDate(p.date)}`;
  if (isNumeric(t.value) && isNumeric(p.value) && sameUnit(t.unit, p.unit)) {
    const now = Number(t.value), was = Number(p.value);
    return now === was ? `Also ${p.value} ${on}` : `${now > was ? "Up" : "Down"} from ${p.value} ${on}`;
  }
  if (t.value.trim().toLowerCase() === p.value.trim().toLowerCase() && sameUnit(t.unit, p.unit)) return `Also ${p.value} ${on}`;
  return `Was ${[p.value, p.unit].filter(Boolean).join(" ")} ${on}`;
}

function changeWord({ test, kind }: Change) {
  const word = flagWord(test.flag);
  if (kind === "back") return <InWord>Back in range</InWord>;
  if (kind === "newly") return <OutChip>Newly {word.toLowerCase()}</OutChip>;
  if (kind === "still") return <OutChip>Still {word.toLowerCase()}</OutChip>;
  return <OutChip>{word}</OutChip>;
}

function ComparedTile({ c, wide }: { c: NonNullable<ReturnType<typeof comparison>>; wide: boolean }) {
  return (
    <section id="compared" aria-label="Compared with your last results" className={`tile scroll-mt-24 p-5 sm:px-[30px] sm:py-7 ${wide ? "lg:col-span-12" : "lg:col-span-5"}`}>
      <h2 className="text-[15px] text-muted-foreground">Compared with your last results</h2>
      <p className="mb-1 mt-2.5 text-[15.5px] leading-[1.45] tracking-[-0.01em] sm:text-[16.5px]">{comparedSentence(c)}</p>
      {c.rows.length > 0 && (
        <ul>
          {c.rows.map((row, i) => (
            <li key={i} className={`grid grid-cols-[1fr_auto] items-center gap-3 py-[13px] ${i ? "border-t border-border" : ""}`}>
              <div className="min-w-0">
                <Link href={`/results/${resultSlug(testKey(row.test))}`} className="font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {row.test.name}
                </Link>
                <p className="text-[13px] text-faint">{moved(row.test)}</p>
              </div>
              <div className="text-right">
                <p className="whitespace-nowrap text-lg tabular-nums tracking-[-0.02em]">
                  {row.test.value}
                  {row.test.unit && <small className="ml-[3px] text-xs tracking-normal text-faint">{row.test.unit}</small>}
                </p>
                <div className="mt-1 flex justify-end">{changeWord(row)}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const doseWords = (m: { name: string; dosage: string }) => [m.name.trim(), m.dosage.trim()].filter(Boolean).join(" ");

function RxGroup({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-3">
      <h3 className="text-[13px] text-faint">{title}</h3>
      <ul>
        {items.map((text, i) => (
          <li key={i} className={`py-2.5 font-medium ${i ? "border-t border-border" : ""}`}>
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A prescription against the one before it. Medicines it leaves out are "not on this one", never "stopped". */
function RxComparedTile({ c, wide }: { c: PrescriptionChanges & { before: NonNullable<PrescriptionChanges["before"]> }; wide: boolean }) {
  const same = !c.added.length && !c.changed.length && !c.left.length;
  return (
    <section id="compared" aria-label="Compared with your last prescription" className={`tile scroll-mt-24 p-5 sm:px-[30px] sm:py-7 ${wide ? "lg:col-span-12" : "lg:col-span-5"}`}>
      <h2 className="text-[15px] text-muted-foreground">Compared with your last prescription</h2>
      <p className="mt-2.5 text-[15.5px] leading-[1.45] tracking-[-0.01em] sm:text-[16.5px]">
        {same ? "The same medicines at the same doses as the " : "Against the "}
        <Link href={`/reports/${c.before.id}`} className="underline decoration-border underline-offset-4 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          prescription of {formatDate(c.before.date)}
        </Link>
        {c.before.by && `, ${c.before.by}`}.
      </p>
      <RxGroup title="New on this one" items={c.added.map(doseWords)} />
      <RxGroup title="Dose changed" items={c.changed.map((d) => `${d.name}: ${d.from} to ${d.to}`)} />
      <RxGroup title="On the last one, not on this one" items={c.left.map(doseWords)} />
      {c.left.length > 0 && (
        <p className="mt-3 text-[13px] text-faint">A medicine left off a prescription isn&apos;t always stopped. Ask the doctor who wrote it.</p>
      )}
    </section>
  );
}

export default async function ReportPage({ params }: { params: { id: string } }) {
  const email = await requireEmail(`/reports/${params.id}`);
  // Results are read alongside: a prescription is compared with the one before it. Both share one read of the reports.
  const [r, results] = await Promise.all([getReport(email, params.id), loadResults(email)]);
  if (!r) notFound();

  const exported = r.read
    ? { fileName: r.fileName, title: r.title, reportType: r.type, date: r.dateIsPrinted ? r.date : null, facility: r.facility,
        tests: r.tests.map(({ previous, ...t }) => t), medicines: r.medicineList, findings: r.notes, summary: r.summary }
    : { fileName: r.fileName, savedOn: r.date, text: r.oldText, summary: r.summary };

  const sections = bySection(r.tests);
  const counted = r.inRange + r.outOfRange > 0;
  const labChanges = comparison(r.tests);
  const lists = r.kind === "prescription" ? results : null;
  const rx = lists ? prescriptionChanges(lists.prescriptions, r.id) : null;
  const rxChanges = rx?.before ? { ...rx, before: rx.before } : null;
  const onCare = !!lists && lists.latestPrescription?.id === r.id;
  const hasCompared = !!labChanges || !!rxChanges;
  const jumps = [
    ...(r.summary || counted ? [{ href: "#summary", label: "Summary" }] : []),
    ...(labChanges ? [{ href: "#compared", label: "Compared with your last results" }] : []),
    ...sections.map((s, i) => ({ href: `#panel-${i}`, label: s.name })),
    ...(r.medicineList.length ? [{ href: "#medicines", label: "Medicines" }] : []),
    ...(r.notes ? [{ href: "#findings", label: "Findings" }] : []),
    { href: "#original", label: "The original file" },
  ];

  return (
    <Page>
      <PageHeader
        back={{ href: "/reports", label: "Reports" }}
        title={r.title}
        subtitle={subtitle(r)}
        actions={
          <>
            <ShareReport report={{ id: r.id, fileName: r.fileName, uploadDate: r.uploadDate, summary: r.summary, shareText: r.shareText }} />
            {r.hasFile && (
              <Button asChild variant="outline">
                <a href={`/api/reports/${r.id}/file`} target="_blank" rel="noopener">
                  <FileText className="h-4 w-4" aria-hidden />
                  <span className="sm:hidden">Original</span>
                  <span className="max-sm:hidden">Open the original</span>
                </a>
              </Button>
            )}
            <Button asChild className="max-sm:order-first">
              <Link href={`/ask?reportId=${r.id}`}>Ask about this report</Link>
            </Button>
          </>
        }
      />

      {sections.length > 1 && (
        <nav aria-label="On this page" className="-mt-2 mb-6 hidden flex-wrap gap-1.5 sm:flex">
          {jumps.map((j) => (
            <a
              key={j.href}
              href={j.href}
              className="inline-flex h-9 items-center rounded-full px-3.5 text-[13.5px] text-muted-foreground hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {j.label}
            </a>
          ))}
        </nav>
      )}

      <div className="grid gap-3 sm:gap-5 lg:grid-cols-12">
        {!r.read && (
          <Tile title="This report hasn't been read into results">
            <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              {r.hasFile ? (
                <>
                  <p className="max-w-[640px] text-muted-foreground">
                    It was saved before Alephra read reports into results. Alephra can read the file you saved now: each
                    result is shown against its range and joins your history.
                  </p>
                  <ReadNow reportId={r.id} />
                </>
              ) : (
                <>
                  <p className="max-w-[640px] text-muted-foreground">
                    It was saved before Alephra read reports into results, so its values can&apos;t be shown against
                    their ranges. Upload it again to see each result.
                  </p>
                  <Button asChild variant="outline" className="flex-none">
                    <Link href="/reports/upload">Upload again</Link>
                  </Button>
                </>
              )}
            </div>
          </Tile>
        )}

        {(r.summary || counted) && <SummaryTile r={r} wide={!hasCompared} />}
        {labChanges && <ComparedTile c={labChanges} wide={!(r.summary || counted)} />}
        {rxChanges && <RxComparedTile c={rxChanges} wide={!(r.summary || counted)} />}

        {sections.map((s, i) => (
          <div key={i} className="lg:col-span-12">
            <PanelTile id={`panel-${i}`} name={s.name} tests={s.tests} link />
          </div>
        ))}

        {r.medicineList.length > 0 && (
          <Tile id="medicines" title="Medicines" aside={<span className="text-[13.5px] text-faint">{plural(r.medicineList.length, "medicine")}</span>}>
            <ul className="mt-1">
              {r.medicineList.map((m, i) => (
                <li key={i} className={`py-[13px] ${i ? "border-t border-border" : ""}`}>
                  <p className="font-medium">{[m.name, m.dosage].filter(Boolean).join(" ")}</p>
                  <p className="text-[13.5px] text-muted-foreground">{[m.frequency, m.duration, m.instructions].filter(Boolean).join(", ")}</p>
                </li>
              ))}
            </ul>
            {onCare && (
              <p className="mt-2 text-[13.5px] text-faint">
                These are the medicines on{" "}
                <Link href="/care#medicines" className="text-foreground underline decoration-border underline-offset-4 hover:decoration-current">
                  Care
                </Link>
                , where you can mark what you have at home and set reminders.
              </p>
            )}
          </Tile>
        )}

        {r.notes && (
          <Tile id="findings" title="Findings, as printed">
            <p className="mt-3 max-w-[760px] whitespace-pre-line leading-relaxed">{r.notes}</p>
          </Tile>
        )}

        {r.oldText && (
          <Tile title="Text read from the report">
            <p className="mt-3 max-w-[760px] whitespace-pre-line text-sm leading-relaxed">{plainText(r.oldText)}</p>
          </Tile>
        )}

        <section id="original" aria-label="The original file" className="tile scroll-mt-24 p-5 sm:px-[26px] sm:py-6 lg:col-span-12">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg tracking-[-0.02em]">The original file</h2>
              <p className="mt-1 break-words text-[13.5px] text-faint">
                {r.fileName}
                {r.fileSize ? `, ${formatBytes(r.fileSize)}` : ""}
              </p>
              <p className="text-[13.5px] text-faint">Saved {formatDate(r.uploadDate)}. Only you can open it, unless you share a link.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <DownloadJson fileName={r.fileName} data={exported} />
              <DeleteReport id={r.id} title={r.title} />
            </div>
          </div>
        </section>
      </div>
    </Page>
  );
}
