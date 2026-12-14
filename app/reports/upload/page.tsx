import type { Metadata } from "next";
import { requireEmail } from "@/lib/reports/session";
import { Page, PageHeader } from "@/components/ui/page-header";
import { UploadReport } from "@/components/reports/upload-report";

export const metadata: Metadata = { title: "Upload a report | Alephra" };
export const dynamic = "force-dynamic";

export default async function UploadPage() {
  await requireEmail("/reports/upload");
  return (
    <Page>
      <PageHeader
        back={{ href: "/reports", label: "Reports" }}
        title="Upload a report"
        description="A lab report, prescription, scan report or discharge summary. Each result is read with its unit and the range your lab printed."
      />
      <UploadReport />
    </Page>
  );
}
