import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { createObservability } from "../dist/index.js";

const originalFetch = globalThis.fetch;

function response(body = "", status = 204) {
  return new Response(status === 204 ? null : body, {
    status,
    headers: { "content-type": "application/json" },
  });
}

function restoreFetch() {
  globalThis.fetch = originalFetch;
}

test.afterEach(restoreFetch);

test("consent writes bypass the lossy queue and await persistence", async () => {
  const requests = [];
  globalThis.fetch = async (url, init) => {
    requests.push({ url, init });
    return response();
  };

  const obs = createObservability({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "secret",
    maxQueue: 0,
    onError: () => {},
  });

  obs.logMessage({
    conversationId: "+15550000001",
    direction: "inbound",
    platform: "imessage",
    externalId: "telemetry-id",
  });
  await obs.setContactOptOut("+15550000001", true);

  assert.equal(requests.length, 1);
  assert.equal(requests[0].init.method, "POST");
  assert.equal(JSON.parse(requests[0].init.body).opted_out !== null, true);
});

test("consent writes reject after durable retries fail", async () => {
  const errors = [];
  let attempts = 0;
  globalThis.fetch = async () => {
    attempts += 1;
    return response("database unavailable", 503);
  };

  const obs = createObservability({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "secret",
    onError: (context, error) => errors.push({ context, error }),
  });

  await assert.rejects(obs.setContactOptOut("+15550000002", true), /503 database unavailable/);
  assert.equal(attempts, 2);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].context, "obs_contacts (after retry)");
});

test("opt-out lookup rejects instead of failing open", async () => {
  const errors = [];
  globalThis.fetch = async () => response("database unavailable", 503);

  const obs = createObservability({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "secret",
    onError: (context, error) => errors.push({ context, error }),
  });

  await assert.rejects(obs.isOptedOut("+15550000003"), /503 database unavailable/);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].context, "opt-out lookup");
});

test("opt-out lookup distinguishes subscribed and opted-out contacts", async () => {
  const payloads = [JSON.stringify([{ opted_out: "2026-08-20T00:00:00.000Z" }]), "[]"];
  globalThis.fetch = async () => response(payloads.shift(), 200);

  const obs = createObservability({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "secret",
  });

  assert.equal(await obs.isOptedOut("+15550000004"), true);
  assert.equal(await obs.isOptedOut("+15550000005"), false);
});

test("409 is tolerated only for messages with an external id", async () => {
  const errors = [];
  globalThis.fetch = async () => response("duplicate", 409);
  const obs = createObservability({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "secret",
    onError: (context, error) => errors.push({ context, error }),
  });

  obs.logMessage({
    conversationId: "+15550000006",
    direction: "inbound",
    platform: "imessage",
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(errors.length, 1);

  obs.logMessage({
    conversationId: "+15550000007",
    direction: "inbound",
    platform: "imessage",
    externalId: "provider-id",
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(errors.length, 1);
});

test("schema scopes provider deduplication to agent and platform", () => {
  const schema = readFileSync(new URL("../schema.sql", import.meta.url), "utf8");
  assert.match(schema, /drop index if exists obs_messages_external;/i);
  assert.match(
    schema,
    /on obs_messages \(agent_id, platform, external_id\)\s+where external_id is not null/i,
  );
  assert.doesNotMatch(schema, /on obs_messages \(external_id\)\s+where external_id is not null/i);
});
