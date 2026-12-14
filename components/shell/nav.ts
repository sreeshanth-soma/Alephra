import { FileText, LayoutGrid, MessageSquare, Mic, Pill, type LucideIcon } from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Path prefixes that mark this item as the current page. The longest match wins. */
  match: string[];
  /** Shown in the phone tab bar as well as the sidebar. */
  phone: boolean;
};

// Each item points at the page that exists today. Later step 6 phases move them to /reports, /results, /ask and /care,
// and add Results once that page exists.
export const NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutGrid, match: ["/dashboard"], phone: true },
  { label: "Reports", href: "/history", icon: FileText, match: ["/history", "/dashboard/timeline"], phone: true },
  { label: "Ask", href: "/analysis", icon: MessageSquare, match: ["/analysis"], phone: true },
  { label: "Voice", href: "/voice", icon: Mic, match: ["/voice"], phone: true },
  { label: "Care", href: "/care-plan", icon: Pill, match: ["/care-plan"], phone: true },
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
