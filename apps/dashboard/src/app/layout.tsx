import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { NavRail } from "@/components/nav-rail";
import "./globals.css";

const aspekta = localFont({
  src: "../fonts/AspektaVF.woff2",
  variable: "--font-aspekta",
  display: "swap",
});
const inter = localFont({
  src: "../fonts/InterVariable.woff2",
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Agent Observability",
  description: "Observability dashboard for chat-based agents.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${aspekta.variable} ${inter.variable}`}>
      <body className="flex h-dvh overflow-hidden bg-background font-inter text-foreground antialiased">
        <NavRail />
        <main className="min-h-0 min-w-0 flex-1 overflow-hidden">{children}</main>
      </body>
    </html>
  );
}
