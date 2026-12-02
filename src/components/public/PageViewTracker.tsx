"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

function getId(storage: Storage, key: string) {
  let v = storage.getItem(key);
  if (!v) {
    v = crypto.randomUUID();
    storage.setItem(key, v);
  }
  return v;
}

/** Records one row per public page view, plus time spent on it when the visitor leaves. */
export default function PageViewTracker() {
  const pathname = usePathname();
  const current = useRef<{ id: string | null; start: number; sessionId: string } | null>(null);
  const firstView = useRef(true);

  useEffect(() => {
    let visitorId: string, sessionId: string;
    try {
      visitorId = getId(localStorage, "fwa-vid");
      sessionId = getId(sessionStorage, "fwa-sid");
    } catch {
      return; // storage blocked (private mode etc): skip tracking
    }

    const flush = () => {
      const c = current.current;
      if (!c?.id) return;
      const payload = JSON.stringify({ id: c.id, session_id: c.sessionId, duration_ms: Date.now() - c.start });
      navigator.sendBeacon?.("/api/analytics/duration", payload);
      c.id = null;
    };

    // Leaving the previous page in a client-side navigation
    flush();

    const params = new URLSearchParams(window.location.search);
    // Referrer is only meaningful on the first page of a visit
    const referrer = firstView.current ? document.referrer : "";
    firstView.current = false;

    const entry = { id: null as string | null, start: Date.now(), sessionId };
    current.current = entry;

    fetch("/api/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        visitor_id: visitorId,
        session_id: sessionId,
        path: pathname,
        referrer,
        utm_source: params.get("utm_source"),
        utm_medium: params.get("utm_medium"),
        utm_campaign: params.get("utm_campaign"),
        paid_click: params.has("gclid") || params.has("fbclid") && params.get("utm_medium") === "paid",
      }),
    })
      .then(r => r.json())
      .then(d => { if (current.current === entry) entry.id = d.id ?? null; })
      .catch(() => {});

    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, [pathname]);

  return null;
}
