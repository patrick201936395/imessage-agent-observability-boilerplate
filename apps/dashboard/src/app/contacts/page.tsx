"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MessageSquare } from "lucide-react";
import type { ContactsPage } from "@/server/observ";
import { PageHeader } from "@/components/page-header";
import { Avatar } from "@/components/avatar";
import { ChannelBadge } from "@/components/channel-badge";
import SearchIcon from "@/components/icons/search";
import { formatDate, formatHandle } from "@/lib/format";

export default function ContactsPageView() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<ContactsPage | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/observ/contacts?search=${encodeURIComponent(search)}&page=${page}`);
      const d = await res.json();
      if (!d.error) setData(d);
    } catch {
      /* best-effort */
    }
  }, [search, page]);

  useEffect(() => {
    load();
    const id = setInterval(load, 12_000);
    return () => clearInterval(id);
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
          eyebrow="Agent / Observability"
          title="Contacts"
          description="Everyone your agent has talked to, learned from live traffic."
        />

        <div className="mb-4 flex items-center gap-2 rounded-lg bg-card px-3 py-2">
          <SearchIcon className="size-4 text-label" />
          <input
            className="w-full bg-transparent font-inter text-[13px] text-foreground outline-none placeholder:text-placeholder"
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or handle"
            value={search}
          />
        </div>

        <div className="overflow-hidden rounded-xl bg-surface ring-1 ring-black/6">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-border-subtle border-b">
                {["Name", "Handle", "Channel", "First seen", ""].map((h, i) => (
                  <th
                    className="px-5 py-3 text-left font-inter font-medium text-2xs text-label uppercase tracking-[0.14em]"
                    key={i}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {contacts.length === 0 ? (
                <tr>
                  <td className="px-5 py-10 text-center font-inter text-[13px] text-muted-foreground" colSpan={5}>
                    {search ? "No matching contacts." : "No contacts yet — they appear as your agent talks to people."}
                  </td>
                </tr>
              ) : null}
              {contacts.map((c) => (
                <tr
                  className="border-border-subtle border-b transition-colors duration-100 last:border-0 hover:bg-card/40"
                  key={c.handle}
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={c.displayName} seed={c.handle} size={32} />
                      <span className="font-inter font-medium text-[14px] text-foreground">
                        {c.displayName?.trim() || formatHandle(c.handle)}
                      </span>
                      {c.optedOut ? (
                        <span className="rounded-sm bg-destructive/10 px-1.5 py-0.5 font-inter font-medium text-[10px] text-destructive uppercase tracking-[0.08em]">
                          Opted out
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-5 py-3 font-inter text-[13px] text-muted-foreground tabular-nums">
                    {formatHandle(c.handle)}
                  </td>
                  <td className="px-5 py-3">
                    <ChannelBadge channel={c.channel} />
                  </td>
                  <td className="px-5 py-3 font-inter text-[13px] text-muted-foreground">{formatDate(c.firstSeen)}</td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      aria-label="Open conversation"
                      className="inline-flex size-8 items-center justify-center rounded-lg text-label transition-colors duration-100 hover:bg-card hover:text-foreground"
                      href={`/inbox/${encodeURIComponent(c.handle)}`}
                    >
                      <MessageSquare className="size-4" strokeWidth={1.75} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <p className="font-inter font-medium text-[11px] text-label uppercase tracking-[0.14em] tabular-nums">
            {total === 0 ? "0 contacts" : `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, total)} of ${total}`}
          </p>
          <div className="flex items-center gap-2">
            <button
              className="cursor-pointer rounded-md border border-transparent px-2.5 py-1 font-inter font-medium text-[11px] text-label hover:border-border-subtle hover:bg-card hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              type="button"
            >
              Previous
            </button>
            <button
              className="cursor-pointer rounded-md border border-transparent px-2.5 py-1 font-inter font-medium text-[11px] text-label hover:border-border-subtle hover:bg-card hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
              type="button"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
