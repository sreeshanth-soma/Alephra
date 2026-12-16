"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/** Says when the connection drops, and briefly when it comes back. Sits above the phone tab bar. */
export function OfflineIndicator() {
  const [state, setState] = useState<"online" | "offline" | "back">("online");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const offline = () => {
      clearTimeout(timer);
      setState("offline");
    };
    const online = () => {
      clearTimeout(timer);
      setState("back");
      timer = setTimeout(() => setState("online"), 3000);
    };
    if (!navigator.onLine) setState("offline");
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, []);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[84px] z-50 flex justify-center px-4 lg:bottom-6">
      {state !== "online" && (
        <p className="flex items-center gap-2 rounded-lg border bg-card px-3.5 py-2 text-[13px] text-foreground shadow-md">
          {state === "offline" && <WifiOff className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
          {state === "offline" ? "You're offline. Reconnect to load or save anything." : "Back online."}
        </p>
      )}
    </div>
  );
}
