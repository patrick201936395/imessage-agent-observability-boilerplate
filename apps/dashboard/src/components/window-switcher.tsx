"use client";

import { useCallback, useEffect, useState } from "react";

const OPTIONS = ["1h", "24h", "7d", "30d"] as const;
export type WindowKey = (typeof OPTIONS)[number];

const STORAGE_KEY = "obs-dashboard.window";

const isWindowKey = (v: unknown): v is WindowKey =>
  OPTIONS.includes(v as WindowKey);

/**
 * Window selection that survives route changes and reloads (localStorage).
 * The saved value is read AFTER mount so the first client render always
 * matches the server-rendered markup (no hydration mismatch); until then the
 * default shows for a frame. Storage failures (private mode, disabled) fall
 * back to plain in-memory state.
 */
export function useWindowSelection(initial: WindowKey = "24h") {
  const [value, setValue] = useState<WindowKey>(initial);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isWindowKey(saved)) setValue(saved);
    } catch {
      /* keep the default */
    }
  }, []);
  const change = useCallback((w: WindowKey) => {
    setValue(w);
    try {
      localStorage.setItem(STORAGE_KEY, w);
    } catch {
      /* best-effort — selection still works for this page's lifetime */
    }
  }, []);
  return [value, change] as const;
}

export function WindowSwitcher({ value, onChange }: { value: WindowKey; onChange: (w: WindowKey) => void }) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg bg-pho-tertiary p-0.5">
      {OPTIONS.map((opt) => (
        <button
          className={`cursor-pointer rounded-md px-2.5 py-1 font-mono text-xs transition-colors duration-100 ${
            opt === value
              ? "border border-pho-secondary bg-pho-primary text-pho-primary shadow-pho-xs"
              : "border border-transparent text-pho-tertiary hover:text-pho-primary"
          }`}
          key={opt}
          onClick={() => onChange(opt)}
          type="button"
        >
          {opt}
        </button>
      ))}
    </div>
  );
}
