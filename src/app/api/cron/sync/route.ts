import { NextResponse, type NextRequest } from "next/server";
import { syncTikTok } from "@/lib/sync";

/** Daily sync (Vercel Cron sends Authorization: Bearer $CRON_SECRET). */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    // ?from=YYYY-MM-DD&to=YYYY-MM-DD (to exclusive): backfill one range instead of the last 7 days.
    const from = request.nextUrl.searchParams.get("from");
    const to = request.nextUrl.searchParams.get("to");
    const range = from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) ? { from, to } : undefined;
    return NextResponse.json({ ok: true, message: await syncTikTok(7, range) });
  } catch (e) {
    return NextResponse.json({ ok: false, message: (e as Error).message }, { status: 500 });
  }
}
