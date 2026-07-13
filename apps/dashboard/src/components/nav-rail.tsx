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

export function NavRail() {
  const pathname = usePathname();
  return (
    <nav className="flex h-full w-16 shrink-0 flex-col items-center gap-1 border-border-subtle border-r bg-background py-4">
      <Link aria-label="Home" className="mb-3 flex size-9 items-center justify-center text-foreground" href="/analytics">
        <PhotonIcon className="size-5" />
      </Link>
      {ITEMS.map(({ href, label, Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            aria-current={active ? "page" : undefined}
            aria-label={label}
            className={`flex size-10 items-center justify-center rounded-lg transition-colors duration-100 ${
              active ? "bg-card text-foreground" : "text-label hover:bg-card/50 hover:text-foreground"
            }`}
            href={href}
            key={href}
            title={label}
          >
            <Icon className="size-[18px]" strokeWidth={1.75} />
          </Link>
        );
      })}
    </nav>
  );
}
