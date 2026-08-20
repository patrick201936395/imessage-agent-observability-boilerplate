"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@photon-ai/pho-ui/components/button";
import { Kbd } from "@photon-ai/pho-ui/components/kbd";
import type { Message } from "@/contracts/observ";
import { channelDef } from "@/channels.config";
import { Avatar } from "./avatar";
import { ChannelBadge } from "./channel-badge";
import { Skeleton } from "./skeleton";
import { api } from "@/lib/api";
import { formatHandle } from "@/lib/format";
import { useAbortablePolling } from "@/hooks/use-abortable-polling";

function bubbleTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function Thread({ conversationId }: { conversationId: string }) {
  // null = not loaded yet (skeleton); [] = loaded, genuinely empty.
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);

  const load = useCallback(async (signal: AbortSignal) => {
    try {
      const res = await fetch(api(`/api/observ/conversations/${encodeURIComponent(conversationId)}`), { signal });
      const data = await res.json();
      if (signal.aborted) return;
      if (Array.isArray(data)) setMessages(data);
    } catch {
      /* best-effort poll */
    }
  }, [conversationId]);

  // Switching threads: drop to the skeleton instead of showing the old thread.
  useEffect(() => {
    setMessages(null);
  }, [conversationId]);

  const refresh = useAbortablePolling(load, 5_000);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && atBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const channel = messages?.length ? messages[messages.length - 1].channel : null;

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(api("/api/observ/send"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ conversationId, text: body }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setText("");
        atBottomRef.current = true;
        refresh();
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
      <header className="flex items-center gap-3 border-pho-secondary border-b px-6 py-4">
        <Avatar seed={conversationId} size={36} />
        <p className="min-w-0 truncate font-medium text-md text-pho-primary">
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
        {messages === null ? (
          <>
            <Skeleton className="h-9 w-52 rounded-2xl" />
            <div className="flex justify-end">
              <Skeleton className="h-9 w-64 rounded-2xl" />
            </div>
            <Skeleton className="h-9 w-40 rounded-2xl" />
          </>
        ) : null}
        {messages !== null && messages.length === 0 ? (
          <p className="py-8 text-center text-pho-secondary text-sm">No messages yet.</p>
        ) : null}
        {(messages ?? []).map((m) => {
          const out = m.direction === "outbound";
          return (
            <div className={`flex ${out ? "justify-end" : "justify-start"}`} key={m.id}>
              <div className={`max-w-[68%] ${out ? "items-end" : "items-start"} flex flex-col gap-0.5`}>
                <div
                  // Outbound bubbles are tinted per-message by channel (registry),
                  // so a mid-thread SMS fallback is visible among iMessage blue.
                  style={out ? { background: channelDef(m.channel).color } : undefined}
                  className={`squircle whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm ${
                    out ? "text-pho-white" : "border border-pho-secondary bg-pho-primary text-pho-primary"
                  }`}
                >
                  {m.contentType === "text" || m.contentType === "card" ? (
                    // Whitespace-only bodies are real messages (players send "\n"
                    // or " ") — show them explicitly instead of an empty bubble.
                    m.text?.trim() ? (
                      m.text
                    ) : (
                      <span className="opacity-60">
                        [{m.text ? "whitespace" : m.contentType}]
                      </span>
                    )
                  ) : (
                    <span className="opacity-70">[{m.contentType}]</span>
                  )}
                </div>
                <span className="px-1 font-mono text-[10px] text-pho-tertiary leading-4">{bubbleTime(m.createdAt)}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-pho-secondary border-t px-6 py-4">
        {error ? <p className="mb-2 text-pho-error text-xs">{error}</p> : null}
        <div className="squircle flex items-end gap-2 rounded-xl border border-pho-secondary bg-pho-primary px-3 py-2">
          <textarea
            className="max-h-32 min-h-[24px] w-full resize-none bg-transparent text-pho-primary text-sm outline-none placeholder:text-pho-placeholder"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Message…"
            rows={1}
            value={text}
          />
          <Button disabled={!text.trim() || sending} loading={sending} onClick={send} size="sm">
            Send
          </Button>
        </div>
        <p className="mt-2 flex items-center gap-1.5 font-mono text-[10px] text-pho-tertiary leading-4">
          <Kbd keys="↵ Enter" /> sends a real message through your agent&rsquo;s control endpoint.
        </p>
      </div>
    </div>
  );
}
