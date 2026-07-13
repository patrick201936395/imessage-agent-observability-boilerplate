import { NextRequest } from "next/server";
import { run } from "@/server/http";
import { messageSeries, normalizeWindow } from "@/server/observ";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const window = normalizeWindow(req.nextUrl.searchParams.get("window"));
  return run(() => messageSeries(window));
}
