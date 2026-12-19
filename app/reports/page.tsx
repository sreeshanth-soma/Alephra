import type { Metadata } from "next";
import { listReports, listWorkingLinks } from "@/lib/reports/records";
import { formatDate } from "@/lib/reports/format";
import { requireEmail } from "@/lib/reports/session";
import { Page, PageHeader } from "@/components/ui/page-header";
import { ReportList } from "@/components/reports/report-list";
import { UploadDropBox } from "@/components/reports/drop-box";
import { SharedLinks } from "@/components/reports/shared-links";

export const metadata: Metadata = { title: "Reports | Alephra" };
export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const email = await requireEmail("/reports");
  const [reports, working] = await Promise.all([listReports(email), listWorkingLinks(email)]);
  // "Prescription, 2 Mar 2026": several reports can share a title.
  const titles = new Map(reports.map((r) => [r.id, `${r.title}, ${formatDate(r.date)}`]));
  const links = working.map((l) => ({ ...l, title: titles.get(l.reportId) ?? l.fileName, reportExists: titles.has(l.reportId) }));
  return (
    <Page>
      {reports.length ? (
        <>
          <ReportList reports={reports} />
          {links.length > 0 && <SharedLinks links={links} />}
        </>
      ) : (
        <>
          <PageHeader
            title="Reports"
            subtitle="None yet"
            description="A lab report, prescription, scan report or discharge summary. Alephra reads each result and puts it against the range your lab printed."
          />
          <UploadDropBox />
          <p className="mt-3 text-[13.5px] text-faint">Only you can open your reports, unless you share a link. You can delete any report.</p>
        </>
      )}
    </Page>
  );
}
