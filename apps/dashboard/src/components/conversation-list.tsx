"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Input } from "@photon-ai/pho-ui/components/input";
import { Badge } from "@photon-ai/pho-ui/components/badge";
import type { Conversation } from "@/server/observ";
import { Avatar } from "./avatar";
import { ChannelBadge } from "./channel-badge";
import { Skeleton } from "./skeleton";
import { api } from "@/lib/api";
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
  // Distinguishes "endpoint failing" from the genuine empty state below; the
  // next successful poll clears it.
  const [error, setError] = useState(false);

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        const res = await fetch(api(`/api/observ/conversations?search=${encodeURIComponent(search)}`), { signal });
        const data = await res.json();
        // Stale responses (typed-past searches, slower earlier polls) must
        // never overwrite fresher results.
        if (signal.aborted) return;
        if (Array.isArray(data)) {
          setError(false);
          setConvos(data);
        } else {
          setError(true);
        }
      } catch {
        if (!signal.aborted) setError(true);
      } finally {
        if (!signal.aborted) setLoaded(true);
      }
    },
    [search]
  );

  useEffect(() => {
    let ctrl: AbortController | null = null;
    const run = () => {
      ctrl?.abort();
      ctrl = new AbortController();
      load(ctrl.signal);
    };
    run();
    const id = setInterval(run, 8_000);
    return () => {
      ctrl?.abort();
      clearInterval(id);
    };
  }, [load]);

  return (
    <div className="flex h-full w-[360px] shrink-0 flex-col border-pho-secondary border-r bg-pho-page">
      <div className="px-5 pt-6 pb-3">
        <h1 className="display-ss02 font-semibold text-display-xs text-pho-primary">Messages</h1>
        <div className="mt-3">
          <Input
            icon={MagnifyingGlassIcon}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or handle"
            size="sm"
            value={search}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!loaded
          ? [0, 1, 2].map((i) => (
              <div className="flex gap-3 border-pho-secondary border-b px-5 py-3.5" key={i}>
                <Skeleton className="size-10 rounded-full" />
                <div className="min-w-0 flex-1">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="mt-2 h-3 w-44" />
                </div>
              </div>
            ))
          : null}
        {loaded && convos.length === 0 && error ? (
          <p className="px-5 py-8 text-center text-pho-error text-sm">Failed to load conversations.</p>
        ) : null}
        {loaded && convos.length === 0 && !error ? (
          <p className="px-5 py-8 text-pho-secondary text-sm">
            {search ? "No matching conversations." : "No conversations yet."}
          </p>
        ) : null}
        {convos.map((c) => {
          const isActive = c.conversationId === active;
          const title = c.displayName?.trim() || formatHandle(c.conversationId);
          const preview = c.lastText?.trim() || (c.lastDirection ? "Attachment" : "");
          return (
            <Link
              className={`flex gap-3 border-pho-secondary border-b px-5 py-3.5 transition-colors duration-100 ${
                isActive ? "bg-pho-secondary-hover" : "hover:bg-pho-primary-hover"
              }`}
              href={`/inbox/${encodeURIComponent(c.conversationId)}`}
              key={c.conversationId}
            >
              <Avatar name={c.displayName} seed={c.conversationId} size={40} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="flex min-w-0 items-center gap-1.5 truncate font-medium text-pho-primary text-sm">
                    <span className="truncate">{title}</span>
                    {c.optedOut ? (
                      <Badge className="shrink-0" color="error" size="sm">
                        Opted out
                      </Badge>
                    ) : null}
                  </p>
                  <span className="shrink-0 font-mono text-[10px] text-pho-tertiary leading-4">
                    {relativeTime(c.lastAt)}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate text-pho-secondary text-xs">
                    {c.lastDirection === "outbound" ? <span className="text-pho-tertiary">You: </span> : null}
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
