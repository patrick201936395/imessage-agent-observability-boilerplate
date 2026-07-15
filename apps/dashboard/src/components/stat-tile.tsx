import type { ReactNode } from "react";
import { Skeleton } from "./skeleton";

/** Quiet label + big PolySans tabular numeral on a pho-primary card. */
export function StatTile({
  label,
  value,
  sub,
  loading = false,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  loading?: boolean;
}) {
  return (
    <div className="squircle rounded-xl border border-pho-secondary bg-pho-primary p-5">
      <p className="text-pho-tertiary text-sm">{label}</p>
      {loading ? (
        <>
          <Skeleton className="mt-3 h-8 w-20" />
          <Skeleton className="mt-3 h-3 w-24" />
        </>
      ) : (
        <>
          <p className="display-ss02 mt-2 font-semibold text-display-sm text-pho-primary tabular-nums">{value}</p>
          {sub ? <p className="mt-2 font-mono text-[11px] text-pho-quaternary leading-4">{sub}</p> : null}
        </>
      )}
    </div>
  );
}
