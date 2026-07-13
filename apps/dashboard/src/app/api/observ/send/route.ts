import { NextRequest } from "next/server";
import { run } from "@/server/http";
import { sendMessage } from "@/server/observ";

export const dynamic = "force-dynamic";

// Same-origin dashboard action; the real boundary is the server→agent hop,
// guarded by AGENT_CONTROL_SECRET inside sendMessage().
export async function POST(req: NextRequest) {
  return run(async () => {
    const { conversationId, text } = (await req.json()) as {
      conversationId?: string;
      text?: string;
    };
    return sendMessage(conversationId ?? "", text ?? "");
  });
}
