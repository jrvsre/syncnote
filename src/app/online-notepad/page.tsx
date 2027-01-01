import type { Metadata } from "next";

import { SeoLandingPage } from "@/components/notes/SeoLandingPage";

export const metadata: Metadata = {
  title: "Online notepad — SyncNote",
  description:
    "A quiet online notepad for writing in the browser and organizing notes in folders.",
  alternates: { canonical: "/online-notepad" },
};

export default function OnlineNotepadPage() {
  return (
    <SeoLandingPage
      titleKey="seoNotepadTitle"
      bodyKey="seoNotepadBody"
      ctaKey="seoNotepadCta"
      href="/new"
    />
  );
}
