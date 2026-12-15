import type { Metadata } from "next";
import { SharedReportView } from "./shared-report";

// Someone's health record: never in search results, and the address isn't passed on to sites it links to.
export const metadata: Metadata = {
  title: "Shared report | Alephra",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function SharedReportPage({ params }: { params: { id: string } }) {
  return <SharedReportView shareId={params.id} />;
}
