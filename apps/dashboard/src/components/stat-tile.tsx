import type { ReactNode } from "react";

/** Quiet label + big Aspekta tabular numeral; alpha-ring card edge. */
export function StatTile({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-xl bg-surface p-5 ring-1 ring-black/6">
      <p className="font-inter text-[13px] text-label">{label}</p>
      <p className="mt-2 font-aspekta font-medium text-[34px] text-foreground leading-none tracking-[-0.02em] tabular-nums">
        {value}
      </p>
      {sub ? <p className="mt-2 font-inter text-[12px] text-muted-foreground">{sub}</p> : null}
    </div>
  );
}
