-- Agent observability — normalized schema. Paste into the Supabase SQL editor
-- (or run via psql). Idempotent: IF NOT EXISTS / DROP IF EXISTS /
-- CREATE OR REPLACE operations are safe to re-run.
--
-- Design notes:
--   • Append-only messages + idempotent external_id = contention-free writes.
--   • `platform` is which network delivered it (imessage, whatsapp, telegram…);
--     `channel` is the sub-transport within it (iMessage vs SMS vs RCS on the
--     Apple line; usually equal to platform elsewhere). No CHECK constraint on
--     either — channels are registry-driven in the app, so adding one needs no
--     migration.
--   • `agent_id` lets one dashboard observe multiple agents.

create table if not exists obs_messages (
  id              bigserial primary key,
  external_id     text,                       -- provider message id, for dedupe
  agent_id        text not null default 'default',
  conversation_id text not null,              -- handle / chat id — the thread key
  direction       text not null check (direction in ('inbound','outbound')),
  platform        text not null,
  channel         text not null default 'unknown',
  content_type    text not null default 'text',
  text            text,
  media_url       text,
  metadata        jsonb not null default '{}',
  created_at      timestamptz not null default now()
);

create index if not exists obs_messages_created      on obs_messages (created_at desc);
create index if not exists obs_messages_conv_created on obs_messages (agent_id, conversation_id, created_at desc);
create index if not exists obs_messages_chan_created on obs_messages (channel, created_at);
-- Provider IDs are only unique within the agent/platform that issued them.
-- Drop the pre-cutover global index for existing installations before creating
-- the scoped identity.
drop index if exists obs_messages_external;
create unique index if not exists obs_messages_agent_platform_external
  on obs_messages (agent_id, platform, external_id)
  where external_id is not null;

create table if not exists obs_contacts (
  agent_id        text not null default 'default',
  handle          text not null,              -- = conversation_id for DMs
  display_name    text,
  platform        text,
  channel         text,                       -- last-known confident channel (sticky)
  opted_out       timestamptz,                -- set when the contact opts out; null = subscribed
  first_seen      timestamptz not null default now(),
  last_seen       timestamptz,
  last_message_at timestamptz,
  metadata        jsonb not null default '{}',
  primary key (agent_id, handle)
);

create index if not exists obs_contacts_last_msg on obs_contacts (agent_id, last_message_at desc nulls last);

-- Service-role only: enable RLS with no policies (anon keys see nothing).
alter table obs_messages enable row level security;
alter table obs_contacts enable row level security;

-- Windowed per-channel aggregate. Channel set is dynamic → grouped rows, not
-- fixed columns; the app folds them into tiles from its channel registry.
create or replace function obs_message_stats(since timestamptz, agent text default 'default')
returns table (channel text, inbound bigint, outbound bigint, total bigint, conversations bigint)
language sql stable as $$
  select
    m.channel,
    count(*) filter (where m.direction = 'inbound')::bigint,
    count(*) filter (where m.direction = 'outbound')::bigint,
    count(*)::bigint,
    count(distinct m.conversation_id)::bigint
  from obs_messages m
  where m.created_at >= since and m.agent_id = agent
  group by m.channel
  order by count(*) desc;
$$;

-- Distinct conversations across all channels (can't be summed from per-channel rows).
create or replace function obs_conversation_count(since timestamptz, agent text default 'default')
returns bigint
language sql stable as $$
  select count(distinct conversation_id)::bigint
  from obs_messages
  where created_at >= since and agent_id = agent;
$$;

-- Time-bucketed volume. bucket = 'hour' | 'day' | 'week'.
create or replace function obs_message_series(since timestamptz, bucket text, agent text default 'default')
returns table (ts timestamptz, inbound bigint, outbound bigint, total bigint)
language sql stable as $$
  select
    date_trunc(bucket, created_at) as ts,
    count(*) filter (where direction = 'inbound')::bigint,
    count(*) filter (where direction = 'outbound')::bigint,
    count(*)::bigint
  from obs_messages
  where created_at >= since and agent_id = agent
  group by 1
  order by 1;
$$;

-- Inbox: roster ordered by recency, latest message via LATERAL index-seek —
-- O(rows returned), flat as obs_messages grows.
create or replace function obs_conversations(search text default null, lim int default 200, agent text default 'default')
returns table (
  conversation_id text,
  display_name    text,
  channel         text,
  last_text       text,
  last_direction  text,
  last_at         timestamptz,
  opted_out       timestamptz
)
language sql stable as $$
  select
    c.handle,
    c.display_name,
    coalesce(c.channel, lm.channel),
    lm.text,
    lm.direction,
    c.last_message_at,
    c.opted_out
  from obs_contacts c
  left join lateral (
    select m.text, m.direction, m.channel
    from obs_messages m
    where m.agent_id = c.agent_id and m.conversation_id = c.handle
    order by m.created_at desc
    limit 1
  ) lm on true
  where c.agent_id = agent
    and c.last_message_at is not null
    and (
      search is null
      or c.handle       ilike '%' || search || '%'
      or c.display_name ilike '%' || search || '%'
    )
  order by c.last_message_at desc
  limit greatest(1, least(lim, 500));
$$;
