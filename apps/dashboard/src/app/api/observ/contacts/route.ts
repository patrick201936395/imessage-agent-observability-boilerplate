import { NextRequest } from "next/server";
import { run } from "@/server/http";
import { listContacts } from "@/server/observ";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const search = sp.get("search") ?? undefined;
  const page = Math.max(0, Number(sp.get("page") ?? 0) || 0);
  return run(() => listContacts(search, page));
}
