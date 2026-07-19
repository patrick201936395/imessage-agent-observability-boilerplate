"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChatCircleIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Badge } from "@photon-ai/pho-ui/components/badge";
import { Button } from "@photon-ai/pho-ui/components/button";
import { Input } from "@photon-ai/pho-ui/components/input";
import type { ContactsPage } from "@/server/observ";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/skeleton";
import { Avatar } from "@/components/avatar";
import { ChannelBadge } from "@/components/channel-badge";
import { api } from "@/lib/api";
import { formatDate, formatHandle } from "@/lib/format";

export default function ContactsPageView() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<ContactsPage | null>(null);
  // Persistent failure must not read as a perpetual skeleton; the next
  // successful poll clears it.
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        const res = await fetch(api(`/api/observ/contacts?search=${encodeURIComponent(search)}&page=${page}`), {
          signal,
        });
        const d = await res.json();
        // A response for a search/page the user has already left (or a slower
        // earlier poll) must never overwrite fresher results.
        if (signal.aborted) return;
        if (d.error) {
          setError(String(d.error));
          return;
        }
        setError(null);
        setData(d);
      } catch {
        if (!signal.aborted) setError("Failed to load contacts");
      }
    },
    [search, page]
  );

  useEffect(() => {
    let ctrl: AbortController | null = null;
    const run = () => {
      ctrl?.abort();
      ctrl = new AbortController();
      load(ctrl.signal);
    };
    run();
    const id = setInterval(run, 12_000);
    return () => {
      ctrl?.abort();
      clearInterval(id);
    };
  }, [load]);

  useEffect(() => {
    setPage(0);
  }, [search]);

  const contacts = data?.contacts ?? [];
  const total = data?.total ?? 0;
  const pageSize = data?.pageSize ?? 25;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-8 py-8">
        <PageHeader
          title="Contacts"
          description="Everyone your agent has talked to, learned from live traffic."
        />

        <div className="mb-4">
          <Input
            icon={MagnifyingGlassIcon}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or handle"
            size="sm"
            value={search}
          />
        </div>

        <div className="squircle overflow-hidden rounded-xl border border-pho-secondary bg-pho-primary">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-pho-secondary border-b">
                {/* Azeret Mono, normal case — Pho bans all-caps small text. */}
                {["Name", "Handle", "Channel", "First seen", ""].map((h, i) => (
                  <th className="px-5 py-3 text-left font-mono font-normal text-pho-tertiary text-xs" key={i}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data === null && error ? (
                <tr>
                  <td className="px-5 py-10 text-center text-pho-error text-sm" colSpan={5}>
                    {error}
                  </td>
                </tr>
              ) : null}
              {data === null && !error
                ? [0, 1, 2].map((i) => (
                    <tr className="border-pho-secondary border-b last:border-0" key={i}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Skeleton className="size-8 rounded-full" />
                          <Skeleton className="h-3.5 w-28" />
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <Skeleton className="h-3.5 w-32" />
                      </td>
                      <td className="px-5 py-3">
                        <Skeleton className="h-4 w-16 rounded-full" />
                      </td>
                      <td className="px-5 py-3">
                        <Skeleton className="h-3.5 w-20" />
                      </td>
                      <td />
                    </tr>
                  ))
                : null}
              {data !== null && contacts.length === 0 ? (
                <tr>
                  <td className="px-5 py-10 text-center text-pho-secondary text-sm" colSpan={5}>
                    {search ? "No matching contacts." : "No contacts yet — they appear as your agent talks to people."}
                  </td>
                </tr>
              ) : null}
              {contacts.map((c) => (
                <tr
                  className="border-pho-secondary border-b transition-colors duration-100 last:border-0 hover:bg-pho-primary-hover"
                  key={c.handle}
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={c.displayName} seed={c.handle} size={32} />
                      <span className="font-medium text-pho-primary text-sm">
                        {c.displayName?.trim() || formatHandle(c.handle)}
                      </span>
                      {c.optedOut ? (
                        <Badge color="error" size="sm">
                          Opted out
                        </Badge>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-5 py-3 font-mono text-pho-secondary text-xs tabular-nums">
                    {formatHandle(c.handle)}
                  </td>
                  <td className="px-5 py-3">
                    <ChannelBadge channel={c.channel} />
                  </td>
                  <td className="px-5 py-3 text-pho-secondary text-sm">{formatDate(c.firstSeen)}</td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      aria-label="Open conversation"
                      className="inline-flex size-8 items-center justify-center rounded-lg text-pho-tertiary transition-colors duration-100 hover:bg-pho-tertiary hover:text-pho-primary"
                      href={`/inbox/${encodeURIComponent(c.handle)}`}
                    >
                      <ChatCircleIcon className="size-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <p className="font-mono text-[11px] text-pho-tertiary leading-4 tabular-nums">
            {total === 0 ? "0 contacts" : `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, total)} of ${total}`}
          </p>
          <div className="flex items-center gap-2">
            <Button
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              size="sm"
              variant="tertiary"
            >
              Previous
            </Button>
            <Button
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
              size="sm"
              variant="tertiary"
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
