/* eslint-disable react/no-unescaped-entities */

import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
// import { Toaster } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { Analytics } from "@vercel/analytics/next";
import SessionWrapper from "@/components/SessionWrapper";
import { AppFrame } from "@/components/shell/app-frame";
import { OfflineIndicator } from "@/components/ui/offline-indicator";
import { FEATURE_FLAGS } from "./feature-flags";

// Self-hosted (latin subset, variable weight) so builds never fetch from Google Fonts. Licences in app/fonts.
const sans = localFont({ src: "./fonts/inter-latin-wght.woff2", variable: "--font-sans", weight: "100 900", display: "swap" });
const serif = localFont({ src: "./fonts/newsreader-latin-opsz.woff2", variable: "--font-serif", weight: "200 800", display: "swap" });

export const metadata: Metadata = {
  title: "Alephra",
  description:
    "Upload a PDF or a photo of a lab report. See every result against the lab's own range, follow each test over time, and ask about your own records.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/logo.jpg", sizes: "any" },
      { url: "/logo.jpg", sizes: "32x32", type: "image/jpeg" },
      { url: "/logo.jpg", sizes: "16x16", type: "image/jpeg" },
    ],
    apple: [
      { url: "/logo.jpg", sizes: "180x180", type: "image/jpeg" },
    ],
    shortcut: "/logo.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${sans.variable} ${serif.variable} font-sans antialiased`}>
        <SessionWrapper>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem={true}
            disableTransitionOnChange
          >
            <TooltipProvider>
              <AppFrame>{children}</AppFrame>
            </TooltipProvider>
            {FEATURE_FLAGS.OFFLINE_INDICATOR && <OfflineIndicator />}
            <Toaster />
            <Analytics />
          </ThemeProvider>
        </SessionWrapper>
      </body>
    </html>
  );
}
