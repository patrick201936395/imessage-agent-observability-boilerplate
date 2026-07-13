"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Conversation } from "@/server/observ";
import { Avatar } from "./avatar";
import { ChannelBadge } from "./channel-badge";
import SearchIcon from "./icons/search";
import { formatHandle, relativeTime } from "@/lib/format";

function activeId(pathname: string): string | null {
  const m = pathname.match(/^\/inbox\/(.+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}

export function ConversationList() {
  const pathname = usePathname();
  const active = activeId(pathname);
  const [convos, setConvos] = useState<Conversation[]>([]);
  const [search, setSearch] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/observ/conversations?search=${encodeURIComponent(search)}`);
      const data = await res.json();
      if (Array.isArray(data)) setConvos(data);
    } catch {
      /* best-effort poll */
    } finally {
      setLoaded(true);
    }
  }, [search]);

  useEffect(() => {
    load();
    const id = setInterval(load, 8_000);
    return () => clearInterval(id);
  }, [load]);

  return (
    <div className="flex h-full w-[360px] shrink-0 flex-col border-border-subtle border-r bg-background">
      <div className="px-5 pt-6 pb-3">
        <h1 className="font-aspekta font-medium text-2xl text-foreground tracking-[-0.015em]">Messages</h1>
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-card px-3 py-2">
          <SearchIcon className="size-4 text-label" />
          <input
            className="w-full bg-transparent font-inter text-[13px] text-foreground outline-none placeholder:text-placeholder"
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or handle"
            value={search}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loaded && convos.length === 0 ? (
          <p className="px-5 py-8 font-inter text-[13px] text-muted-foreground">
            {search ? "No matching conversations." : "No conversations yet."}
          </p>
        ) : null}
        {convos.map((c) => {
          const isActive = c.conversationId === active;
          const title = c.displayName?.trim() || formatHandle(c.conversationId);
          const preview = c.lastText?.trim() || (c.lastDirection ? "Attachment" : "");
          return (
            <Link
              className={`flex gap-3 border-border-subtle border-b px-5 py-3.5 transition-colors duration-100 ${
                isActive ? "bg-card" : "hover:bg-card/50"
              }`}
              href={`/inbox/${encodeURIComponent(c.conversationId)}`}
              key={c.conversationId}
            >
              <Avatar name={c.displayName} seed={c.conversationId} size={40} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="flex min-w-0 items-center gap-1.5 truncate font-inter font-medium text-[14px] text-foreground">
                    <span className="truncate">{title}</span>
                    {c.optedOut ? (
                      <span className="shrink-0 rounded-sm bg-destructive/10 px-1 py-px font-medium text-[9px] text-destructive uppercase tracking-[0.08em]">
                        Opted out
                      </span>
                    ) : null}
                  </p>
                  <span className="shrink-0 font-inter text-[11px] text-label">{relativeTime(c.lastAt)}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate font-inter text-[13px] text-muted-foreground">
                    {c.lastDirection === "outbound" ? <span className="text-label">You: </span> : null}
                    {preview}
                  </p>
                  <ChannelBadge channel={c.channel} />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
