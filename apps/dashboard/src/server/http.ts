import { NextResponse } from "next/server";

/** Uniform route wrapper: JSON success, JSON errors with proper status codes. */
export async function run(fn: () => Promise<unknown>): Promise<NextResponse> {
  try {
    return NextResponse.json(await fn());
  } catch (e) {
    const err = e as Error & { status?: number };
    return NextResponse.json({ error: err.message ?? "internal error" }, { status: err.status ?? 500 });
  }
}
