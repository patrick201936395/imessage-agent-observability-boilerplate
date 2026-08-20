/**
 * Client-safe transport contracts shared by dashboard pages/components and
 * the server-side observability read model.
 */

export const WINDOWS = ["1h", "24h", "7d", "30d"] as const;
export type Window = (typeof WINDOWS)[number];

export type MessageDirection = "inbound" | "outbound";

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

export interface SeriesPoint {
  ts: string;
  inbound: number;
  outbound: number;
  total: number;
}

export interface Conversation {
  conversationId: string;
  displayName: string | null;
  channel: string | null;
  lastText: string | null;
  lastDirection: MessageDirection | null;
  lastAt: string | null;
  optedOut: string | null;
}

export interface Message {
  id: number;
  conversationId: string;
  direction: MessageDirection;
  channel: string;
  contentType: string;
  text: string | null;
  mediaUrl: string | null;
  createdAt: string;
}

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
