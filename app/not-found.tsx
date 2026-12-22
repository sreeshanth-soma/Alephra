import type { Metadata } from "next";
import Link from "next/link";
import { PublicCard } from "@/components/public/public-card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found | Alephra" };

export default function NotFound() {
  return (
    <PublicCard title="Page not found">
      <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
        There&apos;s no page at this address. It may have moved, or the link may be incomplete.
      </p>
      <Button asChild size="lg" className="mt-6 w-full">
        <Link href="/">Go to Alephra</Link>
      </Button>
    </PublicCard>
  );
}
