import { Activity, FileText, LayoutGrid, MessageSquare, Mic, Pill, type LucideIcon } from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Path prefixes that mark this item as the current page. The longest match wins. */
  match: string[];
  /** Shown in the phone tab bar as well as the sidebar. */
  phone: boolean;
};

// Each item points at the page that exists today. Until phase 6 merges them, Care is two pages: /care (the old
// dashboard's reminders, appointments, vitals and prescriptions) and /care-plan. Phase 5 moves Ask to /ask and Voice
// into Ask's microphone, which brings the phone tabs back to five.
export const NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutGrid, match: ["/dashboard"], phone: true },
  { label: "Reports", href: "/reports", icon: FileText, match: ["/reports"], phone: true },
  { label: "Results", href: "/results", icon: Activity, match: ["/results"], phone: true },
  { label: "Ask", href: "/analysis", icon: MessageSquare, match: ["/analysis"], phone: true },
  { label: "Voice", href: "/voice", icon: Mic, match: ["/voice"], phone: true },
  { label: "Care", href: "/care", icon: Pill, match: ["/care", "/care-plan", "/dashboard/vitals"], phone: true },
];

const under = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(prefix + "/");

/** Pages that use the signed-in app shell. Everything else (landing, sign-in, shared reports, legal) is public. */
export const isAppPath = (pathname: string) => NAV.some((item) => item.match.some((p) => under(pathname, p)));

/** The nav item for the current page: the one with the longest matching prefix. */
export function currentItem(pathname: string): NavItem | undefined {
  let best: { item: NavItem; length: number } | undefined;
  for (const item of NAV)
    for (const p of item.match)
      if (under(pathname, p) && (!best || p.length > best.length)) best = { item, length: p.length };
  return best?.item;
}
