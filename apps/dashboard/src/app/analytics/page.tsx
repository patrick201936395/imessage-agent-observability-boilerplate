"use client";

import { useCallback, useEffect, useState } from "react";
import type { MessageStats, SeriesPoint } from "@/server/observ";
import { CHANNELS, channelDef } from "@/channels.config";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/skeleton";
import { StatTile } from "@/components/stat-tile";
import { useWindowSelection, WindowSwitcher } from "@/components/window-switcher";
import { EngagementChart } from "@/components/engagement-chart";
import { api } from "@/lib/api";
import { ratio } from "@/lib/format";

function ChannelMixBar({ stats }: { stats: MessageStats }) {
  const total = stats.total;
  return (
    <div className="squircle rounded-xl border border-pho-secondary bg-pho-primary p-5">
      <p className="mb-3 font-medium text-pho-primary text-sm">Channel mix</p>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-pho-tertiary">
        {total === 0
          ? null
          : stats.channels.map((c) => (
              <div
                key={c.channel}
                style={{ width: `${(c.total / total) * 100}%`, background: channelDef(c.channel).color }}
                title={`${channelDef(c.channel).label}: ${c.total}`}
              />
            ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
        {stats.channels.map((c) => {
          const def = channelDef(c.channel);
          const pct = total > 0 ? Math.round((c.total / total) * 100) : 0;
          return (
            <span className="flex items-center gap-1.5 text-pho-secondary text-xs" key={c.channel}>
              <span className="size-2 rounded-[2px]" style={{ background: def.color }} />
              {def.label === "—" ? "Unknown" : def.label}
              <span className="font-mono text-[10px] text-pho-tertiary leading-4 tabular-nums">
                {c.total} · {pct}%
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  // Persisted across route changes — navigating away and back keeps the pick.
  // Named to avoid shadowing the DOM global `window` for future edits here.
  const [selectedWindow, setSelectedWindow] = useWindowSelection();
  const [stats, setStats] = useState<MessageStats | null>(null);
  // null = not loaded yet (skeleton); [] = loaded, genuinely empty.
  const [series, setSeries] = useState<SeriesPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        const [s, se] = await Promise.all([
          fetch(api(`/api/observ/stats?window=${selectedWindow}`), { signal }).then((r) => r.json()),
          fetch(api(`/api/observ/series?window=${selectedWindow}`), { signal }).then((r) => r.json()),
        ]);
        // A response for a window the user has already left must never commit —
        // without this, the mount-time "24h" fetch can land AFTER the restored
        // selection's fetch and silently overwrite it (switcher says 7d, data
        // says 24h). The abort tie makes response order irrelevant.
        if (signal.aborted) {
          return;
        }
        // Either endpoint failing is an error — a series {error} payload must
        // not be coerced into an empty chart with no indication.
        if (s?.error || se?.error) {
          setError(s?.error ?? se?.error);
          return;
        }
        setError(null);
        setStats(s);
        setSeries(Array.isArray(se) ? se : []);
      } catch {
        if (!signal.aborted) {
          setError("Failed to load analytics");
        }
      }
    },
    [selectedWindow]
  );

  // Window change refetches into stale data — drop to skeletons, not old numbers.
  useEffect(() => {
    setStats(null);
    setSeries(null);
  }, [selectedWindow]);

  useEffect(() => {
    // One controller per poll, aborting the previous — a slow poll landing
    // after a newer one must not overwrite fresher same-window data.
    let ctrl: AbortController | null = null;
    const run = () => {
      ctrl?.abort();
      ctrl = new AbortController();
      load(ctrl.signal);
    };
    run();
    const id = setInterval(run, 10_000);
    return () => {
      ctrl?.abort();
      clearInterval(id);
    };
  }, [load]);

  const count = (key: string) => stats?.channels.find((c) => c.channel === key)?.total ?? 0;
  const pct = (v: number) => (stats && stats.total > 0 ? `${Math.round((v / stats.total) * 100)}% of total` : "—");

  // Ratio tile between the two busiest registry channels in this window.
  const busiest = (stats?.channels ?? [])
    .filter((c) => CHANNELS.some((d) => d.key === c.channel))
    .slice(0, 2);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-8 py-8">
        <PageHeader
          title="Analytics"
          description="Live message volume and channel mix for your agent. Channels are registry-driven — add one in channels.config.ts and it appears everywhere."
          action={<WindowSwitcher onChange={setSelectedWindow} value={selectedWindow} />}
        />

        {error ? (
          <div className="squircle mb-4 rounded-xl border border-pho-error-subtle bg-pho-primary p-5 text-pho-error text-sm">
            {error}
          </div>
        ) : null}

        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile
            label="Total messages"
            loading={!stats}
            value={stats?.total}
            sub={stats ? `${stats.inbound} in · ${stats.outbound} out` : undefined}
          />
          <StatTile label="Conversations" loading={!stats} value={stats?.conversations} sub="unique threads" />
          <StatTile label="Inbound : Outbound" loading={!stats} value={stats ? ratio(stats.inbound, stats.outbound) : null} />
          {!stats || busiest.length === 2 ? (
            <StatTile
              label={
                busiest.length === 2
                  ? `${channelDef(busiest[0].channel).label} : ${channelDef(busiest[1].channel).label}`
                  : "Channel ratio"
              }
              loading={!stats}
              value={busiest.length === 2 ? ratio(busiest[0].total, busiest[1].total) : null}
            />
          ) : (
            <StatTile label="Channel ratio" value="—" sub="needs two active channels" />
          )}
          {CHANNELS.filter((c) => c.tile).map((c) => (
            <StatTile
              key={c.key}
              label={c.label}
              loading={!stats}
              value={stats ? count(c.key) : null}
              sub={stats ? pct(count(c.key)) : undefined}
            />
          ))}
        </section>

        <div className="mt-6">
          {stats ? (
            <ChannelMixBar stats={stats} />
          ) : (
            <div className="squircle rounded-xl border border-pho-secondary bg-pho-primary p-5">
              <p className="mb-3 font-medium text-pho-primary text-sm">Channel mix</p>
              <Skeleton className="h-3 w-full rounded-full" />
              <Skeleton className="mt-3 h-3 w-48" />
            </div>
          )}
        </div>

        <div className="mt-6">
          <h2 className="display-ss02 mb-3 font-semibold text-lg text-pho-primary">Engagement</h2>
          <EngagementChart points={series} window={selectedWindow} />
        </div>
      </div>
    </div>
  );
}
