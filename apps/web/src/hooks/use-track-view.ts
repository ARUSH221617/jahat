"use client";

import { useEffect, useRef } from "react";
import type { ViewEntityType } from "@/lib/views";

interface UseTrackViewOptions {
  entityType: ViewEntityType;
  entityId?: string | null;
  routePath?: string;
  queryString?: string;
  source?: string;
  metadata?: Record<string, unknown>;
  enabled?: boolean;
  onTracked?: (result: { totalViews: number; uniqueViews: number }) => void;
}

export function useTrackView({
  entityType,
  entityId,
  routePath,
  queryString,
  source,
  metadata,
  enabled = true,
  onTracked,
}: UseTrackViewOptions) {
  const lastTrackedKeyRef = useRef<string | null>(null);
  const onTrackedRef = useRef(onTracked);
  onTrackedRef.current = onTracked;

  useEffect(() => {
    if (!enabled || !entityId) return;

    const currentKey = `${entityType}:${entityId}`;
    if (lastTrackedKeyRef.current === currentKey) return;
    lastTrackedKeyRef.current = currentKey;

    const resolvedPath =
      routePath ||
      (typeof window !== "undefined" ? window.location.pathname : "/");
    const resolvedQuery =
      queryString ??
      (typeof window !== "undefined"
        ? window.location.search.replace(/^\?/, "")
        : "");

    const controller = new AbortController();

    fetch("/api/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        entityType,
        entityId,
        routePath: resolvedPath,
        queryString: resolvedQuery || undefined,
        source: source || undefined,
        metadata: metadata || undefined,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (
          data?.recorded &&
          typeof data.totalViews === "number" &&
          onTrackedRef.current
        ) {
          onTrackedRef.current({
            totalViews: data.totalViews,
            uniqueViews: data.uniqueViews ?? data.totalViews,
          });
        }
      })
      .catch(() => {
        // Non-blocking analytics failure
      });

    return () => {
      controller.abort();
    };
  }, [entityType, entityId, routePath, queryString, source, enabled]);
}
