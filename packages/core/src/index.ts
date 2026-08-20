// @agent-obs/core — ingestion SDK for chat-agent observability.
//
// Wrap your agent's message loop with an adapter (see @agent-obs/adapter-*)
// and call obs.logMessage() / obs.upsertContact(). Design (battle-tested on a
// live iMessage agent):
//   • Non-blocking: calls enqueue and return — the reply path never awaits a write.
//   • Bounded: fixed-concurrency pool + capped backlog; sheds under flood
//     rather than exhausting sockets. Observability must never hurt the agent.
//   • Idempotent: scoped (agent, platform, external_id) identity → provider
//     redelivery can't double-count without collapsing other agents/platforms.
//   • Sticky channel: transports are flaky per-message on some providers
//     (e.g. cloud iMessage omits sender.service sometimes). Learn the channel
//     from any confident message, persist it, NEVER downgrade to "unknown".

export interface NormalizedMessage {
  conversationId: string;
  direction: "inbound" | "outbound";
  platform: string;
  /** Sub-transport within the platform (iMessage/SMS/RCS on Apple; usually = platform). */
  channel?: string;
  contentType?: string;
  text?: string;
  mediaUrl?: string;
  externalId?: string;
  timestamp?: Date;
  senderName?: string;
  metadata?: Record<string, unknown>;
}

/** One per messaging platform: maps a native provider message → NormalizedMessage. */
export interface PlatformAdapter<TNative = unknown> {
  platform: string;
  toEvent(native: TNative): NormalizedMessage | null;
}

export interface ObservabilityConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
  agentId?: string;
  maxInflight?: number;
  maxQueue?: number;
  requestTimeoutMs?: number;
  onError?: (context: string, error: unknown) => void;
}

export interface Observability {
  /** Enqueue one message row (non-blocking). Applies the sticky-channel rule. */
  logMessage(m: NormalizedMessage): void;
  /** Upsert the contact roster (throttled to ≤1/min per handle after first sighting). */
  upsertContact(c: { handle: string; displayName?: string; platform?: string; channel?: string; at?: Date }): void;
  /** Channel for an outbound send: memory cache → persisted contact → "unknown". */
  resolveOutboundChannel(handle: string): Promise<string>;
  /** Learn a channel from an inbound hint; returns the resolved channel. */
  channelFor(handle: string, hint?: unknown): string;
  /** Warm the channel cache from persisted contacts (call once at startup). */
  seedChannelCache(): Promise<void>;
  /**
   * Reflect an opt-out/opt-in into the roster (bypasses the upsert throttle).
   * Rejects when the consent state cannot be durably persisted.
   */
  setContactOptOut(handle: string, optedOut: boolean): Promise<void>;
  /**
   * True if the persisted contact has opted out (for send-path guards).
   * Rejects when consent cannot be verified; callers must not send then.
   */
  isOptedOut(handle: string): Promise<boolean>;
}

export function createObservability(cfg: ObservabilityConfig): Observability {
  const agentId = cfg.agentId ?? "default";
  const MAX_INFLIGHT = cfg.maxInflight ?? 8;
  const MAX_QUEUE = cfg.maxQueue ?? 5_000;
  const TIMEOUT = cfg.requestTimeoutMs ?? 5_000;
  const onError = cfg.onError ?? ((ctx, err) => console.error(`[agent-obs] ${ctx}:`, err));

  const H = {
    apikey: cfg.serviceRoleKey,
    authorization: `Bearer ${cfg.serviceRoleKey}`,
    "content-type": "application/json",
  } as const;

  // ---- bounded worker pool -------------------------------------------------
  type Task = () => Promise<void>;
  const queue: Task[] = [];
  let inflight = 0;
  let shed = 0;

  function pump(): void {
    while (inflight < MAX_INFLIGHT && queue.length > 0) {
      const task = queue.shift()!;
      inflight++;
      task()
        .catch(() => {})
        .finally(() => {
          inflight--;
          pump();
        });
    }
  }

  function enqueue(task: Task): void {
    if (queue.length >= MAX_QUEUE) {
      shed++;
      if (shed % 100 === 1) onError("queue", new Error(`saturated — ${shed} writes shed`));
      return;
    }
    queue.push(task);
    pump();
  }

  async function postAttempt(
    table: string,
    body: unknown,
    prefer: string,
    allowDuplicate: boolean,
  ): Promise<void> {
    const res = await fetch(`${cfg.supabaseUrl}/rest/v1/${table}`, {
      method: "POST",
      headers: { ...H, prefer },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    // A 409 is only an expected redelivery when the caller supplied an
    // external id. Other writes must surface conflicts instead of silently
    // treating them as successful.
    if (!res.ok && !(allowDuplicate && res.status === 409)) {
      throw new Error(`${res.status} ${await res.text()}`);
    }
  }

  async function post(
    table: string,
    body: unknown,
    prefer: string,
    retryable: boolean,
    allowDuplicate = false,
  ): Promise<void> {
    try {
      await postAttempt(table, body, prefer, allowDuplicate);
    } catch (err) {
      if (!retryable) return onError(table, err);
      try {
        await postAttempt(table, body, prefer, allowDuplicate);
      } catch (err2) {
        onError(`${table} (after retry)`, err2);
      }
    }
  }

  /** Consent state is not disposable telemetry: callers await this path. */
  async function postRequired(table: string, body: unknown, prefer: string): Promise<void> {
    try {
      await postAttempt(table, body, prefer, false);
    } catch {
      try {
        await postAttempt(table, body, prefer, false);
      } catch (secondError) {
        onError(`${table} (after retry)`, secondError);
        throw secondError;
      }
    }
  }

  // ---- sticky channel ------------------------------------------------------
  const channelCache = new Map<string, string>();

  function confident(ch: unknown): string | null {
    return typeof ch === "string" && ch && ch !== "unknown" ? ch : null;
  }

  function channelFor(handle: string, hint?: unknown): string {
    const h = confident(hint);
    if (h) {
      if (channelCache.size > 50_000) channelCache.clear();
      channelCache.set(handle, h);
      return h;
    }
    return channelCache.get(handle) ?? "unknown";
  }

  async function fetchContact(
    handle: string,
  ): Promise<{ channel?: string | null; opted_out?: string | null } | null> {
    try {
      const res = await fetch(
        `${cfg.supabaseUrl}/rest/v1/obs_contacts?agent_id=eq.${encodeURIComponent(agentId)}&handle=eq.${encodeURIComponent(handle)}&select=channel,opted_out`,
        { headers: H, signal: AbortSignal.timeout(TIMEOUT) },
      );
      if (!res.ok) return null;
      const rows = (await res.json()) as Array<{ channel?: string | null; opted_out?: string | null }>;
      return rows[0] ?? null;
    } catch {
      return null;
    }
  }

  async function fetchOptOut(handle: string): Promise<boolean> {
    const res = await fetch(
      `${cfg.supabaseUrl}/rest/v1/obs_contacts?agent_id=eq.${encodeURIComponent(agentId)}&handle=eq.${encodeURIComponent(handle)}&select=opted_out`,
      { headers: H, signal: AbortSignal.timeout(TIMEOUT) },
    );
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);

    const rows = (await res.json()) as unknown;
    if (!Array.isArray(rows)) throw new Error("invalid opt-out response");
    const row = rows[0];
    if (row === undefined) return false;
    if (!row || typeof row !== "object") throw new Error("invalid opt-out response");
    const optedOut = (row as { opted_out?: unknown }).opted_out;
    if (optedOut !== null && optedOut !== undefined && typeof optedOut !== "string") {
      throw new Error("invalid opt-out response");
    }
    return Boolean(optedOut);
  }

  // ---- contact upsert throttle ---------------------------------------------
  const lastContactWrite = new Map<string, number>();

  return {
    logMessage(m) {
      const channel = channelFor(m.conversationId, m.channel);
      const row: Record<string, unknown> = {
        agent_id: agentId,
        conversation_id: m.conversationId,
        direction: m.direction,
        platform: m.platform,
        channel,
        content_type: m.contentType ?? "text",
        text: m.text ?? null,
        media_url: m.mediaUrl ?? null,
        external_id: m.externalId ?? null,
        metadata: m.metadata ?? {},
      };
      if (m.timestamp) row.created_at = m.timestamp.toISOString();
      enqueue(() =>
        post("obs_messages", row, "return=minimal", Boolean(m.externalId), Boolean(m.externalId)),
      );
    },

    upsertContact(c) {
      const now = Date.now();
      const last = lastContactWrite.get(c.handle);
      if (last && now - last < 60_000) return; // first sighting always writes
      lastContactWrite.set(c.handle, now);
      if (lastContactWrite.size > 50_000) lastContactWrite.clear();

      const iso = (c.at ?? new Date()).toISOString();
      const row: Record<string, unknown> = {
        agent_id: agentId,
        handle: c.handle,
        last_seen: iso,
        last_message_at: iso,
      };
      if (c.displayName) row.display_name = c.displayName;
      if (c.platform) row.platform = c.platform;
      const ch = confident(c.channel); // sticky rule: never downgrade to unknown
      if (ch) row.channel = ch;
      enqueue(() => post("obs_contacts", row, "resolution=merge-duplicates,return=minimal", true));
    },

    channelFor,

    async resolveOutboundChannel(handle) {
      const cached = channelCache.get(handle);
      if (cached) return cached;
      const contact = await fetchContact(handle);
      const ch = confident(contact?.channel);
      if (ch) channelCache.set(handle, ch);
      return ch ?? "unknown";
    },

    async seedChannelCache() {
      try {
        const res = await fetch(
          `${cfg.supabaseUrl}/rest/v1/obs_contacts?agent_id=eq.${encodeURIComponent(agentId)}&select=handle,channel`,
          { headers: H, signal: AbortSignal.timeout(TIMEOUT) },
        );
        if (!res.ok) return;
        const rows = (await res.json()) as Array<{ handle: string; channel?: string }>;
        for (const r of rows) {
          const ch = confident(r.channel);
          if (ch) channelCache.set(r.handle, ch);
        }
      } catch {
        /* best-effort */
      }
    },

    async setContactOptOut(handle, optedOut) {
      const row: Record<string, unknown> = {
        agent_id: agentId,
        handle,
        opted_out: optedOut ? new Date().toISOString() : null,
        last_seen: new Date().toISOString(),
      };
      await postRequired("obs_contacts", row, "resolution=merge-duplicates,return=minimal");
    },

    async isOptedOut(handle) {
      try {
        return await fetchOptOut(handle);
      } catch (err) {
        onError("opt-out lookup", err);
        throw err;
      }
    },
  };
}
