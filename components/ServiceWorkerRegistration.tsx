"use client";

import { useEffect } from "react";
import { formatDetailedError } from "@/lib/error-utils";

/**
 * Registers the PWA Service Worker globally on mount across all routes
 * (including /login and /register) so Android Chrome always detects an
 * active controlling Service Worker for PWA installation.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const registerSw = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });

        registration.update().catch(() => {});
      } catch (err: unknown) {
        console.warn(
          "[PWA]",
          formatDetailedError(err, "Service Worker Registration"),
          err
        );
      }
    };

    if (document.readyState === "complete") {
      registerSw();
    } else {
      window.addEventListener("load", registerSw, { once: true });
      return () => window.removeEventListener("load", registerSw);
    }
  }, []);

  return null;
}
