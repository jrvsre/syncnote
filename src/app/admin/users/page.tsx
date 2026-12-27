import type { Metadata } from "next";

import { AdminUsersPage } from "@/components/admin/AdminUsersPage";

export const metadata: Metadata = {
  title: "Inactive users — SyncNote",
  description: "Admin list of accounts inactive for 12 months.",
};

export default function AdminUsersRoute() {
  return <AdminUsersPage />;
}
