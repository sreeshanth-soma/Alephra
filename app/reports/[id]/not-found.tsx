import Link from "next/link";
import { Page, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";

export default function ReportNotFound() {
  return (
    <Page>
      <PageHeader
        back={{ href: "/reports", label: "Reports" }}
        title="Report not found"
        description="This report isn't in your account. It may have been deleted, or the link is for a different account."
      />
      <Button asChild variant="outline">
        <Link href="/reports">See all reports</Link>
      </Button>
    </Page>
  );
}
