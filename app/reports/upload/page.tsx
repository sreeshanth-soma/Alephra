import type { Metadata } from "next";
import { requireEmail } from "@/lib/reports/session";
import { Page } from "@/components/ui/page-header";
import { UploadReport } from "@/components/reports/upload-report";

export const metadata: Metadata = { title: "Upload a report | Alephra" };
export const dynamic = "force-dynamic";

export default async function UploadPage() {
  await requireEmail("/reports/upload");
  return (
    <Page>
      <UploadReport />
    </Page>
  );
}
