/**
 * Observability read model. All queries hit the normalized tables/functions in
 * packages/core/schema.sql through the service-role client. Aggregates run in
 * SQL (one round-trip); reads are wrapped in a single-flight micro-cache so N
 * concurrent dashboard clients collapse to one query per TTL window.
 */
import { AGENT_ID, db } from "./db";
import {
  WINDOWS,
  type ChannelStat,
  type Contact,
  type ContactsPage,
  type Conversation,
  type Message,
  type MessageStats,
  type SeriesPoint,
  type Window,
} from "@/contracts/observ";

function fail(message: string, status = 500): never {
  const err = new Error(message) as Error & { status: number };
  err.status = status;
  throw err;
}

// ---- single-flight micro-cache ---------------------------------------------
interface CacheEntry {
  at: number;
  value: Promise<unknown>;
}
const cache = new Map<string, CacheEntry>();

function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && now - hit.at < ttlMs) return hit.value as Promise<T>;
  const value = fn().catch((e) => {
    if (cache.get(key)?.value === value) cache.delete(key); // never pin failures
    throw e;
  });
  cache.set(key, { at: now, value });
  if (cache.size > 512) {
    for (const [k, v] of cache) if (now - v.at > 60_000) cache.delete(k);
  }
  return value;
}

// ---- windows -----------------------------------------------------------------
const WINDOW_MS: Record<Window, number> = {
  "1h": 3_600_000,
  "24h": 86_400_000,
  "7d": 604_800_000,
  "30d": 2_592_000_000,
};
const WINDOW_BUCKET: Record<Window, "hour" | "day"> = {
  "1h": "hour",
  "24h": "hour",
  "7d": "day",
  "30d": "day",
};

export function normalizeWindow(raw: string | null | undefined): Window {
  return WINDOWS.includes(raw as Window) ? (raw as Window) : "24h";
}

const sinceIso = (w: Window) => new Date(Date.now() - WINDOW_MS[w]).toISOString();
const n = (v: number | null | undefined): number => Number(v ?? 0);

// ---- stats -------------------------------------------------------------------

export function messageStats(window: Window): Promise<MessageStats> {
  return cached(`stats:${window}`, 4_000, async () => {
    const since = sinceIso(window);
    const [chanRes, convRes] = await Promise.all([
      db().rpc("obs_message_stats", { since, agent: AGENT_ID }),
      db().rpc("obs_conversation_count", { since, agent: AGENT_ID }),
    ]);
    if (chanRes.error) fail(chanRes.error.message);
    if (convRes.error) fail(convRes.error.message);
    const channels: ChannelStat[] = (chanRes.data ?? []).map((r) => ({
      channel: r.channel,
      inbound: n(r.inbound),
      outbound: n(r.outbound),
      total: n(r.total),
      conversations: n(r.conversations),
    }));
    return {
      window,
      total: channels.reduce((s, c) => s + c.total, 0),
      inbound: channels.reduce((s, c) => s + c.inbound, 0),
      outbound: channels.reduce((s, c) => s + c.outbound, 0),
      conversations: n(convRes.data),
      channels,
    };
  });
}

// ---- series ------------------------------------------------------------------
export function messageSeries(window: Window): Promise<SeriesPoint[]> {
  return cached(`series:${window}`, 4_000, async () => {
    const { data, error } = await db().rpc("obs_message_series", {
      since: sinceIso(window),
      bucket: WINDOW_BUCKET[window],
      agent: AGENT_ID,
    });
    if (error) fail(error.message);
    return (data ?? []).map((r) => ({
      ts: r.ts,
      inbound: n(r.inbound),
      outbound: n(r.outbound),
      total: n(r.total),
    }));
  });
}

// ---- conversations -------------------------------------------------------------
export function listConversations(search?: string): Promise<Conversation[]> {
  const term = search?.trim() ? search.trim() : null;
  return cached(`convos:${term ?? ""}`, 3_000, async () => {
    const { data, error } = await db().rpc("obs_conversations", {
      search: term,
      lim: 200,
      agent: AGENT_ID,
    });
    if (error) fail(error.message);
    return (data ?? []).map((r) => ({
      conversationId: r.conversation_id,
      displayName: r.display_name,
      channel: r.channel,
      lastText: r.last_text,
      lastDirection: r.last_direction,
      lastAt: r.last_at,
      optedOut: r.opted_out,
    }));
  });
}

// ---- messages ------------------------------------------------------------------
export async function listMessages(conversationId: string, limit = 500): Promise<Message[]> {
  if (!conversationId) fail("conversationId is required", 400);
  const safeLimit = Math.min(1000, Math.max(1, Math.floor(limit) || 500));
  const { data, error } = await db()
    .from("obs_messages")
    .select("id, conversation_id, direction, channel, content_type, text, media_url, created_at")
    .eq("agent_id", AGENT_ID)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(safeLimit);
  if (error) fail(error.message);
  const rows = (data ?? []).map((r) => ({
    id: r.id,
    conversationId: r.conversation_id,
    direction: r.direction,
    channel: r.channel,
    contentType: r.content_type,
    text: r.text,
    mediaUrl: r.media_url,
    createdAt: r.created_at,
  }));
  return rows.reverse(); // fetched newest-first for the cap; present oldest→newest
}

// ---- contacts -------------------------------------------------------------------
export function listContacts(search?: string, page = 0, pageSize = 25): Promise<ContactsPage> {
  const safePage = Math.max(0, Math.floor(page) || 0);
  const safeSize = Math.min(100, Math.max(1, Math.floor(pageSize) || 25));
  const term = search?.trim() ?? "";
  return cached(`contacts:${term}:${safePage}:${safeSize}`, 5_000, async () => {
    let q = db()
      .from("obs_contacts")
      .select("handle, display_name, platform, channel, first_seen, last_message_at, opted_out", {
        count: "exact",
      })
      .eq("agent_id", AGENT_ID)
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .range(safePage * safeSize, safePage * safeSize + safeSize - 1);
    if (term) {
      const s = `%${term}%`;
      q = q.or(`handle.ilike.${s},display_name.ilike.${s}`);
    }
    const { data, error, count } = await q;
    if (error) fail(error.message);
    const contacts: Contact[] = (data ?? []).map((r) => ({
      handle: r.handle,
      displayName: r.display_name,
      platform: r.platform,
      channel: r.channel,
      firstSeen: r.first_seen,
      lastMessageAt: r.last_message_at,
      optedOut: r.opted_out,
    }));
    return { contacts, total: count ?? contacts.length, page: safePage, pageSize: safeSize };
  });
}

// ---- human-in-loop send ------------------------------------------------------------
/**
 * Proxy to your agent's control endpoint. The agent owns the provider
 * connection; expose a small local HTTP endpoint on it (POST /send
 * { conversationId, text }, shared-secret header) and point
 * AGENT_CONTROL_URL / AGENT_CONTROL_SECRET at it.
 */
export async function sendMessage(conversationId: string, text: string): Promise<{ ok: true }> {
  if (!conversationId?.trim() || !text?.trim()) fail("conversationId and text are required", 400);

  // Opt-out guard (before we ever reach the agent).
  const { data: contact, error } = await db()
    .from("obs_contacts")
    .select("opted_out")
    .eq("agent_id", AGENT_ID)
    .eq("handle", conversationId.trim())
    .maybeSingle();
  if (error) fail("Unable to verify this contact's opt-out status.", 503);
  if (contact?.opted_out) fail("This contact has opted out.", 409);

  const url = process.env.AGENT_CONTROL_URL;
  if (!url) fail("AGENT_CONTROL_URL is not configured", 500);
  let res: Response;
  try {
    res = await fetch(`${url}/send`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(process.env.AGENT_CONTROL_SECRET
          ? { "x-agent-secret": process.env.AGENT_CONTROL_SECRET }
          : {}),
      },
      body: JSON.stringify({ conversationId: conversationId.trim(), text }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    if ((e as Error).name === "TimeoutError") fail("agent send timed out", 504);
    fail("agent is unreachable — is it running?", 502);
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    fail(body.error ?? `agent send failed (${res.status})`, 502);
  }
  return { ok: true };
}
