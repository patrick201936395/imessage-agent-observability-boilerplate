import { NextRequest } from "next/server";
import { run } from "@/server/http";
import { listMessages } from "@/server/observ";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return run(() => listMessages(decodeURIComponent(id)));
}
