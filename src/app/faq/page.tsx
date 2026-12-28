import type { Metadata } from "next";

import { FaqPage } from "@/components/notes/FaqPage";

export const metadata: Metadata = {
  title: "Questions — SyncNote",
  description:
    "Answers about guest limits, account limits, sync, password reset, installing SyncNote, and guest notes.",
};

export default function FaqRoute() {
  return <FaqPage />;
}
