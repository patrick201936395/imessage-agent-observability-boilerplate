"use client";

import { useCallback, useEffect, useState } from "react";
import type { MessageStats, SeriesPoint } from "@/server/observ";
import { CHANNELS, channelDef } from "@/channels.config";
import { PageHeader } from "@/components/page-header";
import { StatTile } from "@/components/stat-tile";
import { WindowSwitcher, type WindowKey } from "@/components/window-switcher";
import { EngagementChart } from "@/components/engagement-chart";
import { ratio } from "@/lib/format";

function ChannelMixBar({ stats }: { stats: MessageStats }) {
  const total = stats.total;
  return (
    <div className="rounded-xl bg-surface p-5 ring-1 ring-black/6">
      <p className="mb-3 font-inter font-medium text-[13px] text-foreground">Channel mix</p>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-card">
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
            <span className="flex items-center gap-1.5 font-inter text-[12px] text-muted-foreground" key={c.channel}>
              <span className="size-2 rounded-[2px]" style={{ background: def.color }} />
              {def.label === "—" ? "Unknown" : def.label}
              <span className="text-label tabular-nums">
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
  const [window, setWindow] = useState<WindowKey>("24h");
  const [stats, setStats] = useState<MessageStats | null>(null);
  const [series, setSeries] = useState<SeriesPoint[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [s, se] = await Promise.all([
        fetch(`/api/observ/stats?window=${window}`).then((r) => r.json()),
        fetch(`/api/observ/series?window=${window}`).then((r) => r.json()),
      ]);
      if (s?.error) {
        setError(s.error);
        return;
      }
      setError(null);
      setStats(s);
      setSeries(Array.isArray(se) ? se : []);
    } catch {
      setError("Failed to load analytics");
    }
  }, [window]);

  useEffect(() => {
    load();
    const id = setInterval(load, 10_000);
    return () => clearInterval(id);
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
          eyebrow="Agent / Observability"
          title="Analytics"
          description="Live message volume and channel mix for your agent. Channels are registry-driven — add one in channels.config.ts and it appears everywhere."
          action={<WindowSwitcher onChange={setWindow} value={window} />}
        />

        {error ? (
          <div className="mb-4 rounded-xl bg-surface p-5 text-[13px] text-destructive ring-1 ring-black/6">{error}</div>
        ) : null}

        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile
            label="Total messages"
            value={stats?.total ?? "—"}
            sub={stats ? `${stats.inbound} in · ${stats.outbound} out` : undefined}
          />
          <StatTile label="Conversations" value={stats?.conversations ?? "—"} sub={stats ? "unique threads" : undefined} />
          <StatTile label="Inbound : Outbound" value={stats ? ratio(stats.inbound, stats.outbound) : "—"} />
          {busiest.length === 2 ? (
            <StatTile
              label={`${channelDef(busiest[0].channel).label} : ${channelDef(busiest[1].channel).label}`}
              value={ratio(busiest[0].total, busiest[1].total)}
            />
          ) : (
            <StatTile label="Channel ratio" value="—" sub="needs two active channels" />
          )}
          {CHANNELS.filter((c) => c.tile).map((c) => (
            <StatTile key={c.key} label={c.label} value={stats ? count(c.key) : "—"} sub={stats ? pct(count(c.key)) : undefined} />
          ))}
        </section>

        <div className="mt-6">{stats ? <ChannelMixBar stats={stats} /> : null}</div>

        <div className="mt-6">
          <h2 className="mb-3 font-aspekta font-medium text-lg text-foreground tracking-[-0.015em]">Engagement</h2>
          <EngagementChart points={series} window={window} />
        </div>
      </div>
    </div>
  );
}
