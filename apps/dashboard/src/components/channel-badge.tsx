import { channelDef } from "@/channels.config";

/** Channel pill — colors/labels come from the registry, never hardcoded. */
export function ChannelBadge({ channel }: { channel: string | null | undefined }) {
  const def = channelDef(channel);
  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] leading-4"
      style={{ background: def.badgeBg, color: def.badgeFg }}
    >
      {def.label}
    </span>
  );
}
