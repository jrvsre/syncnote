import type { Metadata } from "next";

import { SeoLandingPage } from "@/components/notes/SeoLandingPage";

export const metadata: Metadata = {
  title: "Online notepad no sign up — SyncNote",
  description:
    "Start writing without an account. Guest notes stay in this browser until you choose to sync.",
  alternates: { canonical: "/online-notepad-no-sign-up" },
};

export default function OnlineNotepadNoSignUpPage() {
  return (
    <SeoLandingPage
      titleKey="seoNoSignupTitle"
      bodyKey="seoNoSignupBody"
      ctaKey="seoNoSignupCta"
      href="/new"
    />
  );
}
