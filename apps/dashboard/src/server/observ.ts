/**
 * Observability read model. All queries hit the normalized tables/functions in
 * packages/core/schema.sql through the service-role client. Aggregates run in
 * SQL (one round-trip); reads are wrapped in a single-flight micro-cache so N
 * concurrent dashboard clients collapse to one query per TTL window.
 */
import { AGENT_ID, db } from "./db";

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
export type Window = "1h" | "24h" | "7d" | "30d";
export const WINDOWS: Window[] = ["1h", "24h", "7d", "30d"];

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
const n = (v: unknown): number => Number(v ?? 0);

// ---- stats -------------------------------------------------------------------
export interface ChannelStat {
  channel: string;
  inbound: number;
  outbound: number;
  total: number;
  conversations: number;
}

export interface MessageStats {
  window: Window;
  total: number;
  inbound: number;
  outbound: number;
  conversations: number;
  channels: ChannelStat[];
}

export function messageStats(window: Window): Promise<MessageStats> {
  return cached(`stats:${window}`, 4_000, async () => {
    const since = sinceIso(window);
    const [chanRes, convRes] = await Promise.all([
      db().rpc("obs_message_stats", { since, agent: AGENT_ID }),
      db().rpc("obs_conversation_count", { since, agent: AGENT_ID }),
    ]);
    if (chanRes.error) fail(chanRes.error.message);
    if (convRes.error) fail(convRes.error.message);
    const channels = ((chanRes.data as Record<string, unknown>[]) ?? []).map((r) => ({
      channel: String(r.channel),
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
export interface SeriesPoint {
  ts: string;
  inbound: number;
  outbound: number;
  total: number;
}

export function messageSeries(window: Window): Promise<SeriesPoint[]> {
  return cached(`series:${window}`, 4_000, async () => {
    const { data, error } = await db().rpc("obs_message_series", {
      since: sinceIso(window),
      bucket: WINDOW_BUCKET[window],
      agent: AGENT_ID,
    });
    if (error) fail(error.message);
    return ((data as Record<string, unknown>[]) ?? []).map((r) => ({
      ts: String(r.ts),
      inbound: n(r.inbound),
      outbound: n(r.outbound),
      total: n(r.total),
    }));
  });
}

// ---- conversations -------------------------------------------------------------
export interface Conversation {
  conversationId: string;
  displayName: string | null;
  channel: string | null;
  lastText: string | null;
  lastDirection: "inbound" | "outbound" | null;
  lastAt: string | null;
  optedOut: string | null;
}

export function listConversations(search?: string): Promise<Conversation[]> {
  const term = search?.trim() ? search.trim() : null;
  return cached(`convos:${term ?? ""}`, 3_000, async () => {
    const { data, error } = await db().rpc("obs_conversations", {
      search: term,
      lim: 200,
      agent: AGENT_ID,
    });
    if (error) fail(error.message);
    return ((data as Record<string, unknown>[]) ?? []).map((r) => ({
      conversationId: String(r.conversation_id),
      displayName: (r.display_name as string) ?? null,
      channel: (r.channel as string) ?? null,
      lastText: (r.last_text as string) ?? null,
      lastDirection: (r.last_direction as Conversation["lastDirection"]) ?? null,
      lastAt: (r.last_at as string) ?? null,
      optedOut: (r.opted_out as string) ?? null,
    }));
  });
}

// ---- messages ------------------------------------------------------------------
export interface Message {
  id: number;
  conversationId: string;
  direction: "inbound" | "outbound";
  channel: string;
  contentType: string;
  text: string | null;
  mediaUrl: string | null;
  createdAt: string;
}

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
  const rows = ((data as Record<string, unknown>[]) ?? []).map((r) => ({
    id: n(r.id),
    conversationId: String(r.conversation_id),
    direction: r.direction as Message["direction"],
    channel: String(r.channel),
    contentType: String(r.content_type),
    text: (r.text as string) ?? null,
    mediaUrl: (r.media_url as string) ?? null,
    createdAt: String(r.created_at),
  }));
  return rows.reverse(); // fetched newest-first for the cap; present oldest→newest
}

// ---- contacts -------------------------------------------------------------------
export interface Contact {
  handle: string;
  displayName: string | null;
  platform: string | null;
  channel: string | null;
  firstSeen: string;
  lastMessageAt: string | null;
  optedOut: string | null;
}

export interface ContactsPage {
  contacts: Contact[];
  total: number;
  page: number;
  pageSize: number;
}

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
    const contacts = ((data as Record<string, unknown>[]) ?? []).map((r) => ({
      handle: String(r.handle),
      displayName: (r.display_name as string) ?? null,
      platform: (r.platform as string) ?? null,
      channel: (r.channel as string) ?? null,
      firstSeen: String(r.first_seen),
      lastMessageAt: (r.last_message_at as string) ?? null,
      optedOut: (r.opted_out as string) ?? null,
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
  const { data: contact } = await db()
    .from("obs_contacts")
    .select("opted_out")
    .eq("agent_id", AGENT_ID)
    .eq("handle", conversationId.trim())
    .maybeSingle();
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
