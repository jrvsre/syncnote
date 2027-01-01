import type { Metadata } from "next";
import { Suspense } from "react";

import { ShareNotePage } from "@/components/notes/ShareNotePage";

export const metadata: Metadata = {
  title: "Shared note — SyncNote",
  description: "A read-only copy of a SyncNote note.",
  robots: { index: false, follow: false },
};

async function SharedNote({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;
  return <ShareNotePage shareId={shareId} />;
}

export default function SharedNoteRoute({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center bg-canvas text-sm text-muted">
          Loading…
        </div>
      }
    >
      <SharedNote params={params} />
    </Suspense>
  );
}
