import { FileText, Home, MessageCircle, Pill, TrendingUp, type LucideIcon } from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Path prefixes that mark this item as the current page. The longest match wins. */
  match: string[];
};

// The desktop menu, in order. Care holds medicines, reminders, appointments and vitals. Voice is Ask's microphone.
export const NAV: NavItem[] = [
  { label: "Home", href: "/dashboard", icon: Home, match: ["/dashboard"] },
  { label: "Results", href: "/results", icon: TrendingUp, match: ["/results"] },
  { label: "Reports", href: "/reports", icon: FileText, match: ["/reports"] },
  { label: "Ask", href: "/ask", icon: MessageCircle, match: ["/ask"] },
  { label: "Care", href: "/care", icon: Pill, match: ["/care"] },
];

/** The phone tab bar puts Ask in the middle, under the thumb. */
export const PHONE_TABS: NavItem[] = ["Home", "Results", "Ask", "Reports", "Care"].map((l) => NAV.find((i) => i.label === l)!);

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
