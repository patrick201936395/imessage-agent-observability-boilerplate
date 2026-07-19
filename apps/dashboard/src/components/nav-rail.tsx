"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartBarIcon, ChatCircleIcon, UsersIcon } from "@phosphor-icons/react";
import { Badge } from "@photon-ai/pho-ui/components/badge";
import { Separator } from "@photon-ai/pho-ui/components/separator";
import type { ComponentType } from "react";
import PhotonIcon from "./icons/photon-icon";
import { ThemeToggle } from "./theme-toggle";

interface NavItem {
  href: string;
  label: string;
  Icon: ComponentType<{ className?: string }>;
}

const ITEMS: NavItem[] = [
  { href: "/analytics", label: "Analytics", Icon: ChartBarIcon },
  { href: "/inbox", label: "Inbox", Icon: ChatCircleIcon },
  { href: "/contacts", label: "Contacts", Icon: UsersIcon },
];

// Expanded 232px rail, per Pho's nav pattern: same background as the page
// ("typography, not chrome"), 1px hairline edge, state carried by the
// text-pho-* alpha ramp + tertiary fills — never an accent color.
export function NavRail() {
  const pathname = usePathname();
  return (
    <aside className="flex h-full w-58 shrink-0 flex-col border-pho-secondary border-r bg-pho-page px-3 pt-6 pb-8">
      {/* Identity header — carries the product context for every page, so
          individual pages don't repeat an eyebrow. Follows the dashboard rail
          convention: leading mark slot, name owns the line, badge flush right,
          subtitle on a second line aligned under the name. The mark renders
          bare and monochrome (currentColor): Photon's brand rule — never boxed
          into a chip, never tinted. */}
      <Link className="flex items-start gap-2.5 px-2 pb-5" href="/analytics">
        <PhotonIcon className="mt-0.5 size-5 shrink-0 text-pho-primary" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate font-medium text-pho-primary text-sm leading-[1.15] tracking-[-0.01em]">
              Photon
            </span>
            <Badge className="shrink-0 whitespace-nowrap" color="gray" size="sm">
              Open Source
            </Badge>
          </span>
          {/* Azeret Mono, normal case — Pho bans all-caps small text. */}
          <span className="font-mono text-[11px] text-pho-tertiary leading-4">agent / observability</span>
        </span>
      </Link>

      <Separator className="mx-2 mb-3" />

      <nav className="flex flex-col gap-0.5">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2 font-medium text-xs transition-colors duration-100 ${
                active
                  ? "bg-pho-tertiary text-pho-primary"
                  : "text-pho-tertiary hover:bg-pho-secondary-hover hover:text-pho-primary"
              }`}
              href={href}
              key={href}
            >
              <Icon className="size-3.5 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Footer — theme toggle, styled as a nav row so the rail stays one rhythm. */}
      <div className="mt-auto">
        <ThemeToggle />
      </div>
    </aside>
  );
}
