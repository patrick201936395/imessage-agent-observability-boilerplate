import type { SeriesPoint } from "@/server/observ";

// Hand-rolled SVG stacked bar chart (inbound + outbound per bucket).
// Dependency-free; responsive via viewBox.

const INBOUND = "#1bd86c";
const OUTBOUND = "#0f7a43";

function bucketLabel(iso: string, window: string): string {
  const d = new Date(iso);
  if (window === "1h" || window === "24h") return d.toLocaleTimeString("en-US", { hour: "numeric" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function EngagementChart({ points, window }: { points: SeriesPoint[]; window: string }) {
  const W = 720;
  const H = 220;
  const padX = 8;
  const padTop = 24;
  const padBottom = 22;
  const plotH = H - padTop - padBottom;

  const max = Math.max(1, ...points.map((p) => p.total));
  const n = points.length;

  if (n === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl bg-surface ring-1 ring-black/6">
        <p className="font-inter text-[13px] text-muted-foreground">No messages in this window yet.</p>
      </div>
    );
  }

  const slot = (W - padX * 2) / n;
  const barW = Math.min(48, slot * 0.6);

  return (
    <div className="rounded-xl bg-surface p-5 ring-1 ring-black/6">
      <div className="mb-3 flex items-center gap-4">
        <p className="font-inter font-medium text-[13px] text-foreground">Total messages</p>
        <span className="flex items-center gap-1.5 font-inter text-[12px] text-muted-foreground">
          <span className="size-2 rounded-[2px]" style={{ background: INBOUND }} /> Inbound
        </span>
        <span className="flex items-center gap-1.5 font-inter text-[12px] text-muted-foreground">
          <span className="size-2 rounded-[2px]" style={{ background: OUTBOUND }} /> Outbound
        </span>
        <span className="ml-auto font-inter text-[11px] text-label uppercase tracking-[0.14em]">peak {max}</span>
      </div>
      <svg aria-label="Message volume over time" className="w-full" preserveAspectRatio="none" role="img" viewBox={`0 0 ${W} ${H}`}>
        <line stroke="var(--border-subtle)" strokeWidth={1} x1={0} x2={W} y1={H - padBottom} y2={H - padBottom} />
        {points.map((p, i) => {
          const x = padX + i * slot + (slot - barW) / 2;
          const inH = (p.inbound / max) * plotH;
          const outH = (p.outbound / max) * plotH;
          const inY = H - padBottom - inH;
          const outY = inY - outH;
          const showLabel = n <= 16 || i === 0 || i === n - 1 || i % Math.ceil(n / 8) === 0;
          return (
            <g key={p.ts}>
              {p.outbound > 0 ? <rect fill={OUTBOUND} height={outH} rx={2} width={barW} x={x} y={outY} /> : null}
              {p.inbound > 0 ? <rect fill={INBOUND} height={inH} rx={2} width={barW} x={x} y={inY} /> : null}
              {p.total > 0 ? (
                <text fill="var(--muted-foreground)" fontSize={11} textAnchor="middle" x={x + barW / 2} y={outY - 6}>
                  {p.total}
                </text>
              ) : null}
              {showLabel ? (
                <text fill="var(--label)" fontSize={10} textAnchor="middle" x={x + barW / 2} y={H - 6}>
                  {bucketLabel(p.ts, window)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
