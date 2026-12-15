import type { Metadata } from "next";
import { listReports } from "@/lib/reports/records";
import { loadResults, type Results } from "@/lib/reports/results";
import { requireEmail } from "@/lib/reports/session";
import { formatDate, isOutOfRange } from "@/lib/reports/format";
import type { ReportListItem } from "@/lib/reports/records";
import { AskChat } from "@/components/ask/ask-chat";

export const metadata: Metadata = { title: "Ask | Alephra" };
export const dynamic = "force-dynamic";

/** "Creatinine (serum)" reads as "creatinine" mid-sentence; names like eGFR, HbA1c and TSH keep their case. */
const inSentence = (name: string) => {
  const plain = name.replace(/\s*\(.*?\)\s*/g, " ").trim();
  return /^[A-Z][a-z]+(\s[a-z]+)*$/.test(plain) ? plain.toLowerCase() : plain;
};

/** Starting questions built from the user's own records. */
function suggestionsFor(reports: ReportListItem[], results: Results): string[] {
  const out: string[] = [];
  const latestFlagged = results.tests
    .filter((t) => !t.entered && isOutOfRange(t.points.at(-1)!.flag))
    .sort((a, b) => b.points.at(-1)!.date.localeCompare(a.points.at(-1)!.date))[0];
  if (latestFlagged && latestFlagged.points.length > 1) out.push(`How has my ${inSentence(latestFlagged.name)} changed over time?`);
  if (reports[0]) out.push(`What does my latest report, from ${formatDate(reports[0].date)}, show?`);
  if (results.latestPrescription) out.push("What medicines were on my latest prescription?");
  return out;
}

export default async function AskPage({ searchParams }: { searchParams: { reportId?: string; voice?: string } }) {
  const email = await requireEmail("/ask");
  const [reports, results] = await Promise.all([listReports(email), loadResults(email)]);
  const reportId = reports.some((r) => r.id === searchParams.reportId) ? searchParams.reportId! : "";

  return (
    <AskChat
      key={reportId}
      reports={reports.map(({ id, title, date, facility }) => ({ id, title, date, facility }))}
      initialReportId={reportId}
      suggestions={suggestionsFor(reports, results)}
      openVoice={searchParams.voice === "1"}
    />
  );
}
