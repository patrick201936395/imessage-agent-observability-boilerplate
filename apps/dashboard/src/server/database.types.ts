/**
 * Database contract for packages/core/schema.sql.
 *
 * Keep this synchronized with the SQL schema so Supabase query results are
 * checked at the server boundary instead of being treated as untyped records.
 */

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json | undefined };

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      obs_messages: {
        Row: {
          id: number;
          external_id: string | null;
          agent_id: string;
          conversation_id: string;
          direction: "inbound" | "outbound";
          platform: string;
          channel: string;
          content_type: string;
          text: string | null;
          media_url: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: never;
          external_id?: string | null;
          agent_id?: string;
          conversation_id: string;
          direction: "inbound" | "outbound";
          platform: string;
          channel?: string;
          content_type?: string;
          text?: string | null;
          media_url?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: never;
          external_id?: string | null;
          agent_id?: string;
          conversation_id?: string;
          direction?: "inbound" | "outbound";
          platform?: string;
          channel?: string;
          content_type?: string;
          text?: string | null;
          media_url?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      obs_contacts: {
        Row: {
          agent_id: string;
          handle: string;
          display_name: string | null;
          platform: string | null;
          channel: string | null;
          opted_out: string | null;
          first_seen: string;
          last_seen: string | null;
          last_message_at: string | null;
          metadata: Json;
        };
        Insert: {
          agent_id?: string;
          handle: string;
          display_name?: string | null;
          platform?: string | null;
          channel?: string | null;
          opted_out?: string | null;
          first_seen?: string;
          last_seen?: string | null;
          last_message_at?: string | null;
          metadata?: Json;
        };
        Update: {
          agent_id?: string;
          handle?: string;
          display_name?: string | null;
          platform?: string | null;
          channel?: string | null;
          opted_out?: string | null;
          first_seen?: string;
          last_seen?: string | null;
          last_message_at?: string | null;
          metadata?: Json;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      obs_message_stats: {
        Args: { since: string; agent?: string };
        Returns: Array<{
          channel: string;
          inbound: number;
          outbound: number;
          total: number;
          conversations: number;
        }>;
      };
      obs_conversation_count: {
        Args: { since: string; agent?: string };
        Returns: number;
      };
      obs_message_series: {
        Args: { since: string; bucket: "hour" | "day" | "week"; agent?: string };
        Returns: Array<{
          ts: string;
          inbound: number;
          outbound: number;
          total: number;
        }>;
      };
      obs_conversations: {
        Args: { search?: string | null; lim?: number; agent?: string };
        Returns: Array<{
          conversation_id: string;
          display_name: string | null;
          channel: string | null;
          last_text: string | null;
          last_direction: "inbound" | "outbound" | null;
          last_at: string | null;
          opted_out: string | null;
        }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
