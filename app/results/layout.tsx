import Link from "next/link";
import { Upload } from "lucide-react";
import { loadResults, ENTERED_PANEL, type TestHistory } from "@/lib/reports/results";
import { requireEmail } from "@/lib/reports/session";
import { isOutOfRange, plural } from "@/lib/reports/format";
import { seriesOf } from "@/lib/reports/series";
import { Page, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ResultsList } from "@/components/results/results-list";
import { ResultsPane } from "@/components/results/results-pane";
import { Sparkline } from "@/components/results/sparkline";
import { AddResult } from "@/components/results/entered-values";

export const dynamic = "force-dynamic";

/** Panels whose latest results include one outside the range come first, the most recent first. */
function byAttention(tests: TestHistory[]) {
  const lastOut = new Map<string, string>();
  for (const t of tests) {
    const p = t.points.at(-1)!;
    if (isOutOfRange(p.flag) && p.date > (lastOut.get(t.panel) ?? "")) lastOut.set(t.panel, p.date);
  }
  return [...tests].sort((a, b) => (lastOut.get(b.panel) ?? "").localeCompare(lastOut.get(a.panel) ?? ""));
}

export default async function ResultsLayout({ children }: { children: React.ReactNode }) {
  const email = await requireEmail("/results");
  const { tests, reportCount } = await loadResults(email);
  const names = [...new Set(tests.map((t) => t.name))].sort();

  if (!tests.length)
    return (
      <Page>
        <PageHeader title="Results" />
        <div className="max-w-xl rounded-lg border border-border bg-card p-6">
          <h2 className="text-[15px] font-semibold">No results yet</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Upload a lab report and each result appears here, with every earlier result of the same test. You can also add a
            value you have on paper.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button asChild className="gap-2">
              <Link href="/reports/upload">
                <Upload className="h-4 w-4" aria-hidden />
                Upload a report
              </Link>
            </Button>
            <AddResult testNames={names} />
          </div>
        </div>
      </Page>
    );

  const fromReports = tests.filter((t) => t.panel !== ENTERED_PANEL).length;
  const items = byAttention(tests).map((t) => {
    const last = t.points.at(-1)!;
    return { slug: t.slug, name: t.name, panel: t.panel, value: last.value, unit: last.unit, flag: last.flag, spark: <Sparkline series={seriesOf(t.points)} width={72} height={24} /> };
  });

  return (
    <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)]">
      <ResultsPane
        description={`${plural(fromReports, "test")} from ${plural(reportCount, "report")}`}
        actions={<AddResult testNames={names} />}
      >
        <ResultsList tests={items} />
      </ResultsPane>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
