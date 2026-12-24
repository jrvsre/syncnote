"use client";

import { Toaster } from "sonner";

import { useNotesStore } from "@/store/notes-store";

export function AppToaster() {
  const theme = useNotesStore((state) => state.theme);

  return (
    <Toaster
      theme={theme}
      position="bottom-center"
      offset={48}
      gap={8}
      toastOptions={{ duration: 3200 }}
    />
  );
}
