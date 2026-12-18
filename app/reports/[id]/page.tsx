import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { getReport, type ReportDetail } from "@/lib/reports/records";
import { requireEmail } from "@/lib/reports/session";
import { testKey } from "@/lib/ai/standard-tests";
import { flagWord, formatBytes, formatDate, isOutOfRange, plural, resultSlug } from "@/lib/reports/format";
import { Page, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { InWord, OutChip } from "@/components/ui/status";
import { bySection, PanelTile } from "@/components/reports/lab-rows";
import { DeleteReport, DownloadJson, ShareReport } from "@/components/reports/report-actions";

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

/** "17/20 in range" with a bar, for reports with results that have a printed range. */
function CountTile({ r }: { r: ReportDetail }) {
  const ranged = r.inRange + r.outOfRange;
  const noRange = r.testCount - ranged;
  return (
    <section aria-label="Results in this report" className="tile flex flex-col p-5 sm:px-[26px] sm:py-6 lg:col-span-4">
      <h2 className="text-[15px] text-muted-foreground">Results in this report</h2>
      <p className="mt-3 sm:mt-[18px]">
        <span className="text-[84px] font-light leading-[0.9] tracking-[-0.05em] tabular-nums sm:text-[96px]">{r.inRange}</span>
        <span className="text-[30px] tracking-[-0.03em] text-dim">/{ranged} in range</span>
      </p>
      <div className="mt-auto flex gap-[3px] pt-[22px] [&>span]:h-3 [&>span]:rounded-full" aria-hidden>
        {r.inRange > 0 && <span className="bg-[color-mix(in_srgb,var(--in)_55%,transparent)]" style={{ flex: r.inRange }} />}
        {r.outOfRange > 0 && <span className="bg-out" style={{ flex: r.outOfRange }} />}
      </div>
      <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        {r.outOfRange ? <OutChip>{r.outOfRange} outside range</OutChip> : <InWord className="text-sm">All in range</InWord>}
        {noRange > 0 && <span className="text-[13px] text-faint">{plural(noRange, "more result")} with no range printed</span>}
      </div>
    </section>
  );
}

function SummaryTile({ r, wide }: { r: ReportDetail; wide: boolean }) {
  const out = r.tests.filter((t) => isOutOfRange(t.flag));
  return (
    <section id="summary" aria-label="Summary" className={`tile scroll-mt-24 p-5 sm:px-8 sm:py-7 ${wide ? "lg:col-span-12" : "lg:col-span-8"}`}>
      <h2 className="text-[15px] text-muted-foreground">Summary</h2>
      <p className="mb-5 mt-3 max-w-[640px] text-[17px] leading-[1.45] tracking-[-0.015em] sm:text-[21px]">{r.summary}</p>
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

export default async function ReportPage({ params }: { params: { id: string } }) {
  const email = await requireEmail(`/reports/${params.id}`);
  const r = await getReport(email, params.id);
  if (!r) notFound();

  const exported = r.read
    ? { fileName: r.fileName, title: r.title, reportType: r.type, date: r.dateIsPrinted ? r.date : null, facility: r.facility,
        tests: r.tests.map(({ previous, ...t }) => t), medicines: r.medicineList, findings: r.notes, summary: r.summary }
    : { fileName: r.fileName, savedOn: r.date, text: r.oldText, summary: r.summary };

  const sections = bySection(r.tests);
  const counted = r.inRange + r.outOfRange > 0;
  const jumps = [
    ...(r.summary ? [{ href: "#summary", label: "Summary" }] : []),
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
              <p className="max-w-[640px] text-muted-foreground">
                It was saved before Alephra read reports into results, so its values can&apos;t be shown against their
                ranges. Upload it again to see each result.
              </p>
              <Button asChild variant="outline" className="flex-none">
                <Link href="/reports/upload">Upload again</Link>
              </Button>
            </div>
          </Tile>
        )}

        {counted && <CountTile r={r} />}
        {r.summary && <SummaryTile r={r} wide={!counted} />}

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
