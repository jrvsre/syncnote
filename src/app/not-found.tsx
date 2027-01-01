import type { Metadata } from "next";

import { NotFoundPage } from "@/components/notes/NotFoundPage";

export const metadata: Metadata = {
  title: "Page not found — SyncNote",
};

export default function NotFound() {
  return <NotFoundPage />;
}
