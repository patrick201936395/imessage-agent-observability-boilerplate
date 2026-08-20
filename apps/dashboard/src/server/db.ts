import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

let client: SupabaseClient<Database> | null = null;

/** Server-only Supabase client (service role). Never import from client code. */
export function db(): SupabaseClient<Database> {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase is not configured: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY " +
        "(see packages/core/schema.sql for the one-time database setup).",
    );
  }
  client = createClient<Database>(url, key, { auth: { persistSession: false } });
  return client;
}

/** Which agent this dashboard observes (matches the SDK's agentId). */
export const AGENT_ID = process.env.AGENT_ID ?? "default";
