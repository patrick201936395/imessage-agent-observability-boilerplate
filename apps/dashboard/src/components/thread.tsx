"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Message } from "@/server/observ";
import { channelDef } from "@/channels.config";
import { Avatar } from "./avatar";
import { ChannelBadge } from "./channel-badge";
import { formatHandle } from "@/lib/format";

function bubbleTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function Thread({ conversationId }: { conversationId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/observ/conversations/${encodeURIComponent(conversationId)}`);
      const data = await res.json();
      if (Array.isArray(data)) setMessages(data);
    } catch {
      /* best-effort poll */
    }
  }, [conversationId]);

  useEffect(() => {
    load();
    const id = setInterval(load, 5_000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && atBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const channel = messages.length ? messages[messages.length - 1].channel : null;

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/observ/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ conversationId, text: body }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setText("");
        atBottomRef.current = true;
        await load();
      } else {
        setError(data.error ?? "Send failed");
      }
    } catch {
      setError("Send failed — is the agent running?");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-border-subtle border-b px-6 py-4">
        <Avatar seed={conversationId} size={36} />
        <p className="min-w-0 truncate font-inter font-medium text-[15px] text-foreground">
          {formatHandle(conversationId)}
        </p>
        <div className="ml-auto">
          <ChannelBadge channel={channel} />
        </div>
      </header>

      <div
        className="min-h-0 flex-1 space-y-2 overflow-y-auto px-6 py-5"
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        ref={scrollRef}
      >
        {messages.length === 0 ? (
          <p className="py-8 text-center font-inter text-[13px] text-muted-foreground">No messages yet.</p>
        ) : null}
        {messages.map((m) => {
          const out = m.direction === "outbound";
          return (
            <div className={`flex ${out ? "justify-end" : "justify-start"}`} key={m.id}>
              <div className={`max-w-[68%] ${out ? "items-end" : "items-start"} flex flex-col gap-0.5`}>
                <div
                  // Outbound bubbles are tinted per-message by channel (registry),
                  // so a mid-thread SMS fallback is visible among iMessage blue.
                  style={out ? { background: channelDef(m.channel).color } : undefined}
                  className={`rounded-2xl px-3.5 py-2 font-inter text-[14px] leading-[1.4] ${
                    out ? "text-white" : "bg-surface text-foreground ring-1 ring-black/6"
                  }`}
                >
                  {m.contentType === "text" || m.contentType === "card" ? (
                    m.text || <span className="opacity-60">{m.contentType}</span>
                  ) : (
                    <span className="opacity-70">[{m.contentType}]</span>
                  )}
                </div>
                <span className="px-1 font-inter text-[10.5px] text-label">{bubbleTime(m.createdAt)}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-border-subtle border-t px-6 py-4">
        {error ? <p className="mb-2 font-inter text-[12px] text-destructive">{error}</p> : null}
        <div className="flex items-end gap-2 rounded-xl bg-card px-3 py-2">
          <textarea
            className="max-h-32 min-h-[24px] w-full resize-none bg-transparent font-inter text-[14px] text-foreground outline-none placeholder:text-placeholder"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Message… (Enter to send)"
            rows={1}
            value={text}
          />
          <button
            className="shrink-0 cursor-pointer rounded-lg bg-foreground px-3.5 py-1.5 font-inter font-medium text-[13px] text-background transition-opacity duration-150 hover:opacity-90 active:scale-[0.97] disabled:opacity-40"
            disabled={!text.trim() || sending}
            onClick={send}
            type="button"
          >
            {sending ? "Sending…" : "Send"}
          </button>
        </div>
        <p className="mt-2 font-inter text-[11px] text-label">
          Sends a real message through your agent&rsquo;s control endpoint.
        </p>
      </div>
    </div>
  );
}
