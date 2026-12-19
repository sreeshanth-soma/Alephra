import Link from "next/link";
import { Page, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";

export default function TestNotFound() {
  return (
    <Page>
      <PageHeader title="Test not found" description="None of your reports or entries have this test. It may have been deleted." />
      <Button asChild variant="outline">
        <Link href="/dashboard?show=all">See all results</Link>
      </Button>
    </Page>
  );
}
