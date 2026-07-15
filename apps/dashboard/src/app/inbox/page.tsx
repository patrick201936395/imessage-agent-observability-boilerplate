import { IconMessage } from "@tabler/icons-react";

export default function InboxEmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-pho-tertiary">
        <IconMessage className="size-7 text-pho-tertiary" stroke={1.5} />
      </span>
      <div>
        <p className="display-ss02 font-semibold text-pho-primary text-xl">Select a conversation</p>
        <p className="mt-1 text-pho-secondary text-sm">Choose a chat from the list to observe and reply.</p>
      </div>
    </div>
  );
}
