"use client";

import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { toggleTheme } from "@/lib/theme";

// Stateless by design: which icon/label shows is driven purely by CSS against
// html[data-mode], so the row is correct on the very first frame (the head
// script has already stamped the attribute) — no post-mount state read, no
// hydration mismatch. The click handler reads the DOM at call time.
export function ThemeToggle() {
  return (
    <button
      className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 font-medium text-pho-tertiary text-xs transition-colors duration-100 hover:bg-pho-secondary-hover hover:text-pho-primary"
      onClick={toggleTheme}
      type="button"
    >
      <MoonIcon className="size-3.5 shrink-0 [[data-mode=dark]_&]:hidden" />
      <SunIcon className="hidden size-3.5 shrink-0 [[data-mode=dark]_&]:inline" />
      <span className="[[data-mode=dark]_&]:hidden">Dark mode</span>
      <span className="hidden [[data-mode=dark]_&]:inline">Light mode</span>
    </button>
  );
}
