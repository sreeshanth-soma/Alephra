import type { Metadata } from "next";
import { Suspense } from "react";
import SignInPageContent from "./SignInPageContent";

export const metadata: Metadata = { title: "Sign in | Alephra" };

export default function SignInPage() {
  // The content reads the URL's callbackUrl and error, so it renders in the browser.
  return (
    <Suspense>
      <SignInPageContent />
    </Suspense>
  );
}
