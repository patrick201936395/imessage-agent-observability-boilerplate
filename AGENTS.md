# Agent setup runbook

You are an AI coding agent helping a user install this observability stack for
their chat-based agent (iMessage, WhatsApp, Telegram, …). Follow the steps in
order; each has a verification. Ask the user for anything marked **ASK**.

## What you are installing

```
user's agent ──adapter──▶ @agent-obs/core ──▶ user's Supabase (obs_messages / obs_contacts)
                                                     ▲
apps/dashboard (Next.js) ── /api/observ/* ───────────┘     inbox "Send" ──▶ agent's control endpoint
```

Three pieces: a database schema, an ingestion SDK wired into the user's agent,
and a dashboard. The user needs their own Supabase project (free tier is fine).

## Security invariants (never violate)

- The Supabase **service-role key** is server-only. Never prefix env vars with
  `NEXT_PUBLIC_`, never import `src/server/*` from client components.
- Never commit `.env.local` (gitignored — keep it that way). Never paste the
  user's keys into code, docs, or commit messages.
- The dashboard has no auth of its own — it is for localhost or a private
  deployment. Warn the user before any public deploy.

## Step 1 — prerequisites

- Node 20+ (`node --version`).
- **ASK**: which database backend? (See "Choosing your database" in README.md.)
  - **Supabase** (default, recommended to start) — works with this repo as-is.
    If they don't have a project, have them create one at supabase.com; you
    cannot do this for them.
  - **Neon / other plain Postgres** — same `schema.sql` via
    `psql "$DATABASE_URL" -f packages/core/schema.sql`, but you must ALSO swap
    two transport points before anything works: the core SDK's PostgREST
    writes → a `pg` insert sink, and the dashboard's `db().rpc(...)` calls in
    `apps/dashboard/src/server/observ.ts` → a `pg`/`postgres.js` client calling
    the same SQL functions. Budget ~30 minutes; the SQL is unchanged.
  - **ClickHouse** — only for very high volume (millions of messages/day);
    steer new users to Supabase and revisit later per the README.

## Step 2 — install

```bash
npm install
```
Verify: `npm run typecheck` exits clean.

## Step 3 — database schema

Apply `packages/core/schema.sql` to the user's Supabase project. Idempotent —
safe to re-run. Paths, best first:

1. `psql "$DATABASE_URL" -f packages/core/schema.sql` if they have a connection string.
2. `supabase db push` / SQL via the Supabase CLI if installed and linked.
3. Otherwise: copy the FILE CONTENTS (never the file path) to the clipboard
   (`pbcopy < packages/core/schema.sql` on macOS) and have the user paste into
   the Supabase SQL editor and Run. Expected: "Success. No rows returned."

Known pitfall: if a later schema change errors with `42P13 cannot change
return type of existing function`, add `drop function if exists <name>(<arg
types>);` before the `create or replace`.

## Step 4 — dashboard env

```bash
cp apps/dashboard/.env.example apps/dashboard/.env.local
```
**ASK** the user for (from Supabase → Project Settings → API):
- `SUPABASE_URL` — the project URL
- `SUPABASE_SERVICE_ROLE_KEY` — the service_role secret (not the anon key)

Leave `AGENT_ID=default` unless they run multiple agents. Generate
`AGENT_CONTROL_SECRET` yourself: `openssl rand -base64 24`.

## Step 5 — dashboard up

```bash
npm run dev   # → http://localhost:3000
```
Verify: `curl -s "http://localhost:3000/api/observ/stats?window=24h"` returns
`{"window":"24h","total":0,...}` (zeros = schema + env are correct).
If it returns `Could not find the table 'public.obs_messages'` → Step 3 didn't
run against this project.

## Step 6 — instrument the user's agent

Find the user's agent code (**ASK** where it lives). Two integration points:

**Inbound** — in their message-receive loop:
```ts
import { createObservability } from "@agent-obs/core";
const obs = createObservability({
  supabaseUrl: process.env.SUPABASE_URL!,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
});
await obs.seedChannelCache(); // once at startup

// per inbound message (use an adapter from packages/adapters, or map by hand):
obs.logMessage(event);                      // non-blocking, never throws
obs.upsertContact({ handle: event.conversationId, platform: event.platform, channel: event.channel });
```

**Outbound** — after each send:
```ts
const channel = await obs.resolveOutboundChannel(handle);
obs.logMessage({ conversationId: handle, direction: "outbound", platform: "<platform>", channel, text, externalId: sent?.id });
```

If no adapter exists for their platform, write one: copy
`packages/adapters/spectrum-imessage/src/index.ts` and reimplement `toEvent()`.
Read that file first — its comments encode the production pitfalls (per-message
transport is optional on some providers; the core's sticky-channel rule covers it).

If the agent runs in its own repo, either `npm install <path-to>/packages/core`
or copy `packages/core/src/index.ts` in (it is dependency-free by design).

## Step 7 — human-in-loop send (optional but recommended)

The dashboard's inbox composer POSTs to the agent's control endpoint. Add to
the agent a small HTTP server:
- `POST /send` body `{ conversationId, text }`, reject unless header
  `x-agent-secret` matches `AGENT_CONTROL_SECRET`; then call the agent's own
  send function. Bind to `127.0.0.1`.
- `GET /health` → `{ ok: true }`.
- For opt-out compliance, refuse when `await obs.isOptedOut(conversationId)`;
  the check rejects when consent cannot be verified, which must also refuse
  the send.

Set `AGENT_CONTROL_URL` (e.g. `http://127.0.0.1:4100`) and the shared
`AGENT_CONTROL_SECRET` in BOTH the agent's env and `apps/dashboard/.env.local`.

## Step 8 — end-to-end verification

1. Start the agent; send it a real message from a phone/account.
2. `curl -s "http://localhost:3000/api/observ/stats?window=24h"` — total ≥ 1.
3. Open `/inbox` — the conversation appears with a channel badge; open the
   thread and reply — the message arrives on the real device and the outbound
   row appears on the next poll.
4. If channels show as "unknown":
   - Occasional "unknown" — the provider omitted the transport on that message;
     expected, self-corrects via the sticky-channel cache.
   - Persistent "unknown" on EVERY message — either the adapter's `channel`
     mapping is wrong, or the provider never surfaces the sub-transport on this
     line type (e.g. Spectrum shared-pool cloud lines). For the latter, opt in
     to a platform default:
     `createSpectrumIMessageAdapter({ assumeChannel: "iMessage" })`.
     Do NOT set `assumeChannel` on dedicated lines — it would shadow real
     per-message SMS/RCS values.

## Adding a channel/platform later

1. New adapter in `packages/adapters/<platform>/` (one `toEvent()`).
2. New entry in `apps/dashboard/src/channels.config.ts` (key must match what
   the adapter emits). No schema migration needed — channels are not
   CHECK-constrained by design.
