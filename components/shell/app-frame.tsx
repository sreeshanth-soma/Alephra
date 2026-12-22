"use client";

import { usePathname } from "next/navigation";

import { PublicFrame } from "@/components/public/public-chrome";
import { AppShell } from "./app-shell";
import { isAppPath } from "./nav";

/** App pages get the signed-in shell; public pages (landing, sign-in, legal, shared reports) a plain header and footer. */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  if (isAppPath(pathname)) return <AppShell>{children}</AppShell>;
  return <PublicFrame pathname={pathname}>{children}</PublicFrame>;
}
