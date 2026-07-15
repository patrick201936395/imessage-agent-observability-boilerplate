import type { CSSProperties } from "react";

/** Pulse placeholder block, pho-tertiary fill — size it with width/height utilities. */
export function Skeleton({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={`block animate-pulse rounded-md bg-pho-tertiary ${className}`} style={style} />;
}
