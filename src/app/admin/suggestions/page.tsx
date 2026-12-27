import type { Metadata } from "next";

import { AdminSuggestionsPage } from "@/components/admin/AdminSuggestionsPage";

export const metadata: Metadata = {
  title: "Suggestions — SyncNote",
  description: "Admin inbox for product suggestions.",
};

export default function AdminSuggestionsRoute() {
  return <AdminSuggestionsPage />;
}
