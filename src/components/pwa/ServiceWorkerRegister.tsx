"use client";

import { useEffect } from "react";

/**
 * Registers the installable-app service worker in production builds.
 * Development skips registration so Turbopack HMR is not intercepted.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    void navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
  }, []);

  return null;
}
