"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { GoogleSignIn } from "@/components/public/google-sign-in";
import { PublicCard } from "@/components/public/public-card";

// NextAuth sends ?error= with one of its codes when sign-in fails.
const ERRORS: Record<string, string> = {
  AccessDenied: "Google sign-in was cancelled or not allowed.",
  Configuration: "Sign-in isn't working right now. Please try again later.",
};
const DEFAULT_ERROR = "Google sign-in didn't finish. Please try again.";

/** A page on this site to return to. NextAuth passes full URLs; anything off this site goes to Home. */
function returnPath(raw: string | null) {
  if (!raw || typeof window === "undefined") return "/dashboard";
  try {
    const url = new URL(raw, window.location.origin);
    return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : "/dashboard";
  } catch {
    return "/dashboard";
  }
}

const link =
  "rounded text-foreground underline decoration-line-strong underline-offset-[3px] hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function SignInPageContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { status } = useSession();
  const callbackUrl = returnPath(params.get("callbackUrl"));
  const error = params.get("error");

  // Already signed in: go where the visitor was headed.
  useEffect(() => {
    if (status === "authenticated") router.replace(callbackUrl);
  }, [status, callbackUrl, router]);

  return (
    <PublicCard title="Sign in to Alephra">
      <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
        Use your Google account. Your reports are saved to it, and no other account can open them.
      </p>
      {error && (
        <p role="alert" className="mt-5 rounded-2xl bg-out-chip px-4 py-3 text-sm text-out-text">
          {ERRORS[error] ?? DEFAULT_ERROR}
        </p>
      )}
      <div className="mt-7 grid">
        <GoogleSignIn callbackUrl={callbackUrl} />
      </div>
      <p className="mt-5 text-[13px] leading-relaxed text-muted-foreground">
        By signing in, you agree to the{" "}
        <Link href="/terms" className={link}>
          Terms of Service
        </Link>{" "}
        and the{" "}
        <Link href="/privacy" className={link}>
          Privacy Policy
        </Link>
        .
      </p>
    </PublicCard>
  );
}
