"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, MessageSquare, Users } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import PhotonIcon from "./icons/photon-icon";

interface NavItem {
  href: string;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const ITEMS: NavItem[] = [
  { href: "/analytics", label: "Analytics", Icon: BarChart3 },
  { href: "/inbox", label: "Inbox", Icon: MessageSquare },
  { href: "/contacts", label: "Contacts", Icon: Users },
];

// Expanded 232px rail, per the design system's nav pattern: same background as
// the page ("typography, not chrome"), 1px hairline edge, state carried by the
// gray text ramp + bg-card fills — never an accent color.
export function NavRail() {
  const pathname = usePathname();
  return (
    <aside className="flex h-full w-58 shrink-0 flex-col border-border-subtle border-r bg-background px-3 pt-6 pb-8">
      {/* identity header */}
      <Link className="flex items-center gap-3 px-2 pb-5" href="/analytics">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card ring-1 ring-black/10">
          <PhotonIcon className="size-4 text-foreground" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-aspekta font-medium text-foreground text-sm leading-[1.15] tracking-[-0.01em]">
            Photon
          </span>
          <span className="mt-0.5 block truncate font-inter font-medium text-2xs text-label uppercase tracking-[0.18em]">
            Unofficial
          </span>
        </span>
      </Link>

      <div className="mx-2 mb-3 h-px bg-border-subtle" />

      <nav className="flex flex-col gap-0.5">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2 font-inter font-medium text-[12.5px] leading-[1.2] transition-colors duration-100 ${
                active ? "bg-card text-foreground" : "text-label hover:bg-card/50 hover:text-foreground"
              }`}
              href={href}
              key={href}
            >
              <Icon className="size-3.5 shrink-0" strokeWidth={1.75} />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
