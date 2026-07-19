// Channel registry — THE extension point for new platforms/transports.
// Add an entry here and the badge, thread bubbles, channel-mix bar, and
// analytics tiles all pick it up. No other dashboard change needed.

export interface ChannelDef {
  /** Matches the `channel` value your adapter emits. */
  key: string;
  label: string;
  /** Solid color — thread bubbles, chart segments. Saturated enough to read
      on both palettes, so it's a single value. */
  color: string;
  /** Badge tint. `light-dark()` pairs — they resolve against the page's
      color-scheme (pho's data-mode), so badges flip with the theme. Only
      valid where the value lands in CSS (all current consumers are inline
      styles); don't feed these to canvas/JS color math. */
  badgeBg: string;
  badgeFg: string;
  /** Show a dedicated KPI tile on the analytics page. */
  tile?: boolean;
}

export const CHANNELS: ChannelDef[] = [
  {
    key: "iMessage",
    label: "iMessage",
    color: "#0a84ff",
    badgeBg: "light-dark(#e3edfd, #16283f)",
    badgeFg: "light-dark(#4285f4, #7ab0ff)",
    tile: true,
  },
  {
    key: "SMS",
    label: "SMS",
    color: "#34c759",
    badgeBg: "light-dark(#dcfce7, #12301f)",
    badgeFg: "light-dark(#15803d, #4ade80)",
    tile: true,
  },
  {
    key: "RCS",
    label: "RCS",
    color: "#7b61ff",
    badgeBg: "light-dark(#f4e3ff, #2a1f3f)",
    badgeFg: "light-dark(#b641ff, #c98aff)",
    tile: true,
  },
  {
    key: "WhatsApp",
    label: "WhatsApp",
    color: "#25d366",
    badgeBg: "light-dark(#dcf7e8, #103228)",
    badgeFg: "light-dark(#0b7a53, #34d399)",
    tile: true,
  },
  {
    key: "Telegram",
    label: "Telegram",
    color: "#2aabee",
    badgeBg: "light-dark(#e0f2fd, #12293a)",
    badgeFg: "light-dark(#1a8ac9, #5abdf0)",
  },
];

export const UNKNOWN_CHANNEL: ChannelDef = {
  key: "unknown",
  label: "—",
  color: "#3a3a3c",
  badgeBg: "light-dark(#eeeeee, #2c2c2e)",
  badgeFg: "light-dark(#6b6b6b, #98989d)",
};

export function channelDef(key: string | null | undefined): ChannelDef {
  return CHANNELS.find((c) => c.key === key) ?? UNKNOWN_CHANNEL;
}
