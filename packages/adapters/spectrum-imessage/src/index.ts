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

/** Raw provider content before the adapter validates the fields it consumes. */
export interface SpectrumIMessageContentLike {
  type: string;
  text?: unknown;
  mimeType?: unknown;
  [key: string]: unknown;
}

/** Structural type for a Spectrum iMessage inbound message (SDK-agnostic). */
export interface SpectrumIMessageLike {
  id: string;
  timestamp?: Date;
  sender?: { id?: string; service?: string; name?: string };
  content: SpectrumIMessageContentLike;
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
        if (typeof msg.content.text !== "string") return null;
        return { ...base, contentType: "text", text: msg.content.text };
      }
      if (msg.content.type === "attachment") {
        if (typeof msg.content.mimeType !== "string" || !msg.content.mimeType) return null;
        const mime = msg.content.mimeType;
        return { ...base, contentType: mime.startsWith("image/") ? "image" : "attachment" };
      }
      return null; // reactions, typing, etc. — opt in per agent if wanted
    },
  };
}

/** Default instance for dedicated lines: reports only what the provider surfaces. */
export const spectrumIMessageAdapter: PlatformAdapter<SpectrumIMessageLike> =
  createSpectrumIMessageAdapter();

/** Anything that can deliver content to a conversation (a Spectrum space). */
export interface SpaceLike {
  send(...content: unknown[]): Promise<unknown>;
}

/**
 * Space resolution for outbound sends — control endpoint included.
 *
 * A live-spaces map (filled from inbound events) is empty after every
 * redeploy, so a control-endpoint send that only does spaces.get(handle)
 * fails until the person texts again. resolve() adds mint-on-miss: live map
 * first, then space creation from the bare handle — Spectrum can mint a DM
 * space with no inbound event this boot.
 *
 *   const spaces = createSpaceResolver({ mint: (h) => im.space.create(h) });
 *   // inbound loop:            spaces.remember(msg.sender.id, space);
 *   // any outbound (control /send, webhooks, broadcasts):
 *   const space = await spaces.resolve(conversationId);
 *   if (space) await space.send(text);
 *
 * Minting is iMessage-handle-gated (E.164 by default) because other
 * platforms' sender ids aren't phone numbers and keep live-space-only
 * semantics; pass handlePattern to widen it.
 */
export function createSpaceResolver<S extends SpaceLike>(options: {
  mint: (handle: string) => Promise<S>;
  handlePattern?: RegExp;
}): {
  remember(handle: string, space: S): void;
  resolve(handle: string): Promise<S | null>;
} {
  // One entry per conversation handle — the same lifetime and growth profile
  // as the live-sessions map every agent already keeps, so no size bound.
  const live = new Map<string, S>();
  // In-flight mints, memoized so concurrent resolve() calls for one handle
  // share a single mint instead of creating redundant spaces. Failures are
  // not cached: the entry clears and the next resolve() retries.
  const minting = new Map<string, Promise<S | null>>();
  const pattern = options.handlePattern ?? /^\+\d{7,15}$/;
  return {
    remember(handle, space) {
      live.set(handle, space);
    },
    async resolve(handle) {
      const cached = live.get(handle);
      if (cached) return cached;
      if (!pattern.test(handle)) return null;
      const inFlight = minting.get(handle);
      if (inFlight) return inFlight;
      const mint = options
        .mint(handle)
        .then((space) => {
          live.set(handle, space);
          return space;
        })
        .catch((err: unknown) => {
          console.error(`space mint failed for …${handle.slice(-4)}`, err);
          return null;
        })
        .finally(() => {
          minting.delete(handle);
        });
      minting.set(handle, mint);
      return mint;
    },
  };
}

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
