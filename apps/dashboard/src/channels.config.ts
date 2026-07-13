// Channel registry — THE extension point for new platforms/transports.
// Add an entry here and the badge, thread bubbles, channel-mix bar, and
// analytics tiles all pick it up. No other dashboard change needed.

export interface ChannelDef {
  /** Matches the `channel` value your adapter emits. */
  key: string;
  label: string;
  /** Solid color — thread bubbles, chart segments. */
  color: string;
  /** Badge tint (light bg + readable fg on the paper palette). */
  badgeBg: string;
  badgeFg: string;
  /** Show a dedicated KPI tile on the analytics page. */
  tile?: boolean;
}

export const CHANNELS: ChannelDef[] = [
  { key: "iMessage", label: "iMessage", color: "#0a84ff", badgeBg: "#e3edfd", badgeFg: "#4285f4", tile: true },
  { key: "SMS", label: "SMS", color: "#34c759", badgeBg: "#dcfce7", badgeFg: "#15803d", tile: true },
  { key: "RCS", label: "RCS", color: "#7b61ff", badgeBg: "#f4e3ff", badgeFg: "#b641ff", tile: true },
  { key: "WhatsApp", label: "WhatsApp", color: "#25d366", badgeBg: "#dcf7e8", badgeFg: "#0b7a53", tile: true },
  { key: "Telegram", label: "Telegram", color: "#2aabee", badgeBg: "#e0f2fd", badgeFg: "#1a8ac9" },
];

export const UNKNOWN_CHANNEL: ChannelDef = {
  key: "unknown",
  label: "—",
  color: "#3a3a3c",
  badgeBg: "#eeeeee",
  badgeFg: "#6b6b6b",
};

export function channelDef(key: string | null | undefined): ChannelDef {
  return CHANNELS.find((c) => c.key === key) ?? UNKNOWN_CHANNEL;
}
