"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Run keyed polling with one controller per request. A dependency change,
 * interval tick, or unmount aborts the previous request so stale responses
 * cannot commit state for a screen the user has already left.
 */
export function useAbortablePolling(
  load: (signal: AbortSignal) => Promise<void>,
  intervalMs: number,
): () => void {
  const loadRef = useRef(load);
  const controllerRef = useRef<AbortController | null>(null);
  const activeRef = useRef(false);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  const refresh = useCallback(() => {
    if (!activeRef.current) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    void loadRef.current(controller.signal).catch(() => {
      // Consumers own their user-visible error state; this prevents an
      // unexpected loader rejection from becoming an unhandled promise.
    });
  }, []);

  useEffect(() => {
    activeRef.current = true;
    refresh();
    const interval = window.setInterval(refresh, intervalMs);

    return () => {
      activeRef.current = false;
      controllerRef.current?.abort();
      controllerRef.current = null;
      window.clearInterval(interval);
    };
  }, [load, intervalMs, refresh]);

  return refresh;
}
