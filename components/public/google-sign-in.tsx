"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { useSignedIn } from "./public-chrome";

const big = "h-12 px-5 text-[15px] sm:h-12";

/** Starts Google sign-in. NextAuth only follows a callbackUrl on this site. */
export function GoogleSignIn({ callbackUrl = "/dashboard" }: { callbackUrl?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      className={big}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        // The page goes to Google; if that fails, let the user try again.
        signIn("google", { callbackUrl }).catch(() => setBusy(false));
      }}
    >
      {busy ? "Opening Google" : "Continue with Google"}
    </Button>
  );
}

/** The landing page's main action: sign in, or open the app when already signed in. */
export function StartButton() {
  const signedIn = useSignedIn();
  if (!signedIn) return <GoogleSignIn />;
  return (
    <Button asChild className={big}>
      <Link href="/dashboard">Open Alephra</Link>
    </Button>
  );
}
