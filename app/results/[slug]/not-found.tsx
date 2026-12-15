import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function TestNotFound() {
  return (
    <div className="max-w-[720px] px-4 pb-16 pt-5 sm:px-8 sm:pt-8 lg:px-11 lg:pt-9">
      <h1 className="font-serif text-[28px] font-normal leading-[1.12] tracking-[-0.015em] sm:text-4xl">Test not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">None of your reports or entries have this test. It may have been deleted.</p>
      <Button asChild variant="outline" className="mt-6">
        <Link href="/results">See all results</Link>
      </Button>
    </div>
  );
}
