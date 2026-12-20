"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Badge } from "@/components/ui/badge";
import type { SourceStatus } from "@/lib/knowledge/queries";

const labels = {
  uploading: { text: "Upload not finished", tone: "warning" },
  queued: { text: "Waiting", tone: "neutral" },
  processing: { text: "Reading…", tone: "neutral" },
  ready: { text: "Ready", tone: "success" },
  failed: { text: "Couldn't be read", tone: "warning" },
} as const;

export function SourceStatusBadge({ status }: { status: SourceStatus }) {
  const { text, tone } = labels[status];
  return <Badge tone={tone}>{text}</Badge>;
}

const INTERVAL_MS = 2_500;
/** Stop asking eventually: something is stuck, and the owner can reload. */
const MAX_REFRESHES = 120;

/** Rendered while something is being read: reloads the page's data. */
export function RefreshWhileReading() {
  const router = useRouter();
  useEffect(() => {
    let count = 0;
    const timer = setInterval(() => {
      if (++count >= MAX_REFRESHES) clearInterval(timer);
      if (document.visibilityState === "visible") router.refresh();
    }, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
