"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-runs the server page every few seconds, for a short while, so a pending payment updates itself. */
export function AutoRefresh({ everyMs = 4000, maxTries = 45 }: { everyMs?: number; maxTries?: number }) {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const id = setInterval(() => {
      if (++tries > maxTries) return clearInterval(id);
      router.refresh();
    }, everyMs);
    return () => clearInterval(id);
  }, [router, everyMs, maxTries]);
  return null;
}
