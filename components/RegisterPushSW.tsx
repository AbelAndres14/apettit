"use client";

import { useEffect } from "react";

export function RegisterPushSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "development") {
      void navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          const scriptUrl = registration.active?.scriptURL || registration.waiting?.scriptURL || registration.installing?.scriptURL || "";
          if (scriptUrl.endsWith("/sw.js")) void registration.unregister();
        }
      });
    }

    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;

    navigator.serviceWorker
      .register("/push-sw.js", { scope: "/" })
      .catch(() => {
        // SW no disponible, ignorar
      });
  }, []);

  return null;
}
