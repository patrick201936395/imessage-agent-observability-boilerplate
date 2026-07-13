import { NextRequest } from "next/server";
import { run } from "@/server/http";
import { listConversations } from "@/server/observ";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const search = req.nextUrl.searchParams.get("search") ?? undefined;
  return run(() => listConversations(search));
}
