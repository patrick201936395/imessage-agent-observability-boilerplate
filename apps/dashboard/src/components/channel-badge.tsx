import { channelDef } from "@/channels.config";

/** Channel pill — colors/labels come from the registry, never hardcoded. */
export function ChannelBadge({ channel }: { channel: string | null | undefined }) {
  const def = channelDef(channel);
  return (
    <span
      className="inline-flex items-center rounded-sm px-1.5 py-0.5 font-inter font-medium text-[10px]"
      style={{ background: def.badgeBg, color: def.badgeFg }}
    >
      {def.label}
    </span>
  );
}
