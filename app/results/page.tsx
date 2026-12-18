import type { Metadata } from "next";
import Link from "next/link";
import { Upload } from "lucide-react";
import { loadResults } from "@/lib/reports/results";
import { requireEmail } from "@/lib/reports/session";
import { groupBySystem, type SystemGroup } from "@/lib/reports/systems";
import { plural } from "@/lib/reports/format";
import { Page, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ResultRow } from "@/components/results/result-row";
import { ResultsBoard, type BoardGroup } from "@/components/results/results-board";
import { AddResult } from "@/components/results/entered-values";

export const metadata: Metadata = { title: "Results | Alephra" };
export const dynamic = "force-dynamic";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthYear = (day: string, short = false) => {
  const m = MONTHS[Number(day.slice(5, 7)) - 1];
  return `${short ? m.slice(0, 3) : m} ${day.slice(0, 4)}`;
};

function boardGroup(g: SystemGroup): BoardGroup {
  const oldMonths = [...new Set(g.tests.filter((t) => t.state === "old").map(({ test }) => test.points.at(-1)!.date.slice(0, 7)))];
  return {
    key: g.system.key,
    name: g.system.name,
    out: g.out,
    old: g.old,
    inRange: g.inRange,
    ranged: g.ranged,
    oldWhen: oldMonths.length === 1 ? monthYear(`${oldMonths[0]}-01`, true) : null,
    rows: g.tests.map(({ test, state }) => ({
      slug: test.slug,
      search: [test.name, ...test.points.map((p) => p.printedName), g.system.name].join(" ").toLowerCase(),
      state,
      row: <ResultRow test={test} state={state} />,
    })),
  };
}

export default async function ResultsPage() {
  const email = await requireEmail("/results");
  const { tests } = await loadResults(email);
  const names = [...new Set(tests.map((t) => t.name))].sort();

  if (!tests.length)
    return (
      <Page>
        <PageHeader
          title="Results"
          subtitle="None yet"
          description="Upload a lab report and each result appears here, grouped by body system, with every earlier result of the same test. You can also add a result you have on paper."
        />
        <div className="flex flex-wrap gap-2.5">
          <Button asChild className="gap-2">
            <Link href="/reports/upload">
              <Upload className="h-4 w-4" aria-hidden />
              Upload a report
            </Link>
          </Button>
          <AddResult testNames={names} />
        </div>
      </Page>
    );

  const today = new Date().toISOString().slice(0, 10);
  const groups = groupBySystem(tests, today).map(boardGroup);
  const entered = groups.find((g) => g.key === "entered") ?? null;
  const fromReports = tests.filter((t) => !t.entered);
  const labReports = new Set(fromReports.flatMap((t) => t.points.flatMap((p) => (p.reportId ? [p.reportId] : [])))).size;
  const days = tests.flatMap((t) => t.points.map((p) => p.date)).sort();
  const [first, last] = [monthYear(days[0]), monthYear(days.at(-1)!)];

  return (
    <Page>
      <ResultsBoard
        groups={groups.filter((g) => g.key !== "entered")}
        entered={entered}
        enteredAction={<AddResult testNames={names} size="sm" className="-mt-1 max-sm:h-11" />}
        subtitle={fromReports.length ? `${plural(fromReports.length, "test")} from ${plural(labReports, "lab report")}` : `${plural(tests.length, "test")} entered by you`}
        subtitleShort={fromReports.length ? `${plural(fromReports.length, "test")} from ${plural(labReports, "report")}` : `${plural(tests.length, "test")} entered by you`}
        span={first === last ? first : `${first} to ${last}`}
      />
    </Page>
  );
}
