// Reference adapter: Spectrum (spectrum-ts) iMessage provider → NormalizedMessage.
//
// Field notes learned from production:
//   • The transport (iMessage/SMS/RCS) rides on message.sender.service WHEN the
//     provider surfaces it. On DEDICATED lines it arrives per-message but
//     intermittently — the core SDK's sticky-channel rule covers the gaps.
//     On SHARED-POOL cloud lines (current spectrum-ts) it is absent on every
//     message, so the sticky rule never learns a value and the channel stays
//     "unknown" forever. For that case, opt in to a platform default with
//     createSpectrumIMessageAdapter({ assumeChannel: "iMessage" }).
//     The default is deliberately opt-in: on a dedicated line an unconditional
//     fallback would masquerade as a confident value and overwrite genuinely
//     learned SMS/RCS channels in the sticky cache and persisted contacts.
//   • Do NOT call space.getMembers() to get it — that throws UnsupportedError
//     on DMs ("only group chats support listing members").
//   • Outbound send() results don't carry the transport (and Apple decides
//     SMS fallback asynchronously) — use obs.resolveOutboundChannel(handle).

import type { NormalizedMessage, PlatformAdapter } from "@agent-obs/core";

/** Structural type for a Spectrum iMessage inbound message (SDK-agnostic). */
export interface SpectrumIMessageLike {
  id: string;
  timestamp?: Date;
  sender?: { id?: string; service?: string; name?: string };
  content:
    | { type: "text"; text: string }
    | { type: "attachment"; mimeType: string; name?: string }
    | { type: string; [k: string]: unknown };
  extra?: { isFromMe?: boolean };
}

export interface SpectrumIMessageAdapterOptions {
  /**
   * Channel to assume when the provider omits `sender.service`.
   * Set to "iMessage" on shared-pool cloud lines, where the sub-transport is
   * never surfaced and everything would otherwise stay "unknown".
   * Leave unset on dedicated lines so real per-message SMS/RCS values are
   * never shadowed by an assumption.
   */
  assumeChannel?: string;
}

export function createSpectrumIMessageAdapter(
  options: SpectrumIMessageAdapterOptions = {},
): PlatformAdapter<SpectrumIMessageLike> {
  return {
    platform: "imessage",

    toEvent(msg): NormalizedMessage | null {
      const handle = msg.sender?.id;
      if (!handle) return null;
      if (msg.extra?.isFromMe) return null; // provider echo of our own send

      const base = {
        conversationId: handle,
        direction: "inbound" as const,
        platform: "imessage",
        // Prefer the reported sub-transport ("iMessage" | "SMS" | "RCS");
        // fall back to the opt-in assumption (shared-pool lines), else leave
        // undefined and let the core's sticky-channel rule resolve it.
        channel: msg.sender?.service ?? options.assumeChannel,
        externalId: msg.id,
        timestamp: msg.timestamp,
        senderName: msg.sender?.name,
      };

      if (msg.content.type === "text") {
        return { ...base, contentType: "text", text: (msg.content as { text: string }).text };
      }
      if (msg.content.type === "attachment") {
        const mime = (msg.content as { mimeType: string }).mimeType;
        return { ...base, contentType: mime.startsWith("image/") ? "image" : "attachment" };
      }
      return null; // reactions, typing, etc. — opt in per agent if wanted
    },
  };
}

/** Default instance for dedicated lines: reports only what the provider surfaces. */
export const spectrumIMessageAdapter: PlatformAdapter<SpectrumIMessageLike> =
  createSpectrumIMessageAdapter();

/**
 * Helper for the outbound side. Call after each space.send():
 *
 *   const channel = await obs.resolveOutboundChannel(handle);
 *   obs.logMessage(outboundEvent(handle, text, channel, sent?.id));
 */
export function outboundEvent(
  handle: string,
  text: string | undefined,
  channel: string,
  externalId?: string,
  contentType: string = "text",
): NormalizedMessage {
  return {
    conversationId: handle,
    direction: "outbound",
    platform: "imessage",
    channel,
    contentType,
    text,
    externalId,
  };
}
