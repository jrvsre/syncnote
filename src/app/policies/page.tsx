import type { Metadata } from "next";

import { PoliciesPage } from "@/components/notes/PoliciesPage";

export const metadata: Metadata = {
  title: "Policies — SyncNote",
  description:
    "How SyncNote handles guest notes, account encryption, passwords, and the public source code.",
};

export default function PoliciesRoute() {
  return <PoliciesPage />;
}
