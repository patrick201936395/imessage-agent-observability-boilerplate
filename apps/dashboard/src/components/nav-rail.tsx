"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconChartBar, IconMessage, IconUsers } from "@tabler/icons-react";
import { Badge } from "@photon-ai/pho-ui/components/badge";
import { Separator } from "@photon-ai/pho-ui/components/separator";
import type { ComponentType } from "react";
import PhotonIcon from "./icons/photon-icon";

interface NavItem {
  href: string;
  label: string;
  Icon: ComponentType<{ className?: string; stroke?: number }>;
}

const ITEMS: NavItem[] = [
  { href: "/analytics", label: "Analytics", Icon: IconChartBar },
  { href: "/inbox", label: "Inbox", Icon: IconMessage },
  { href: "/contacts", label: "Contacts", Icon: IconUsers },
];

// Expanded 232px rail, per Pho's nav pattern: same background as the page
// ("typography, not chrome"), 1px hairline edge, state carried by the
// text-pho-* alpha ramp + tertiary fills — never an accent color.
export function NavRail() {
  const pathname = usePathname();
  return (
    <aside className="flex h-full w-58 shrink-0 flex-col border-pho-secondary border-r bg-pho-page px-3 pt-6 pb-8">
      {/* identity header */}
      <Link className="flex items-center gap-3 px-2 pb-5" href="/analytics">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pho-tertiary ring-1 ring-black/10">
          <PhotonIcon className="size-4 text-pho-primary" />
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium text-pho-primary text-sm leading-[1.15] tracking-[-0.01em]">
            Photon
          </span>
          <Badge className="whitespace-nowrap" color="brand" size="sm">
            Open Source
          </Badge>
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
              <Icon className="size-3.5 shrink-0" stroke={1.75} />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
