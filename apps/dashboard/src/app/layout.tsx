import type { Metadata } from "next";
import type { ReactNode } from "react";
import { NavRail } from "@/components/nav-rail";
import "./globals.css";

export const metadata: Metadata = {
  title: "Agent Observability",
  description: "Observability dashboard for chat-based agents.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="flex h-dvh overflow-hidden bg-pho-page font-sans text-pho-primary antialiased">
        <NavRail />
        <main className="min-h-0 min-w-0 flex-1 overflow-hidden">{children}</main>
      </body>
    </html>
  );
}
