import { MessageSquare } from "lucide-react";

export default function InboxEmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-card">
        <MessageSquare className="size-7 text-label" strokeWidth={1.5} />
      </span>
      <div>
        <p className="font-aspekta font-medium text-xl text-foreground tracking-[-0.015em]">
          Select a conversation
        </p>
        <p className="mt-1 font-inter text-[13px] text-muted-foreground">
          Choose a chat from the list to observe and reply.
        </p>
      </div>
    </div>
  );
}
