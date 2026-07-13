import type { ReactNode } from "react";
import { ConversationList } from "@/components/conversation-list";

export default function InboxLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full">
      <ConversationList />
      <div className="min-h-0 min-w-0 flex-1">{children}</div>
    </div>
  );
}
