import { NextResponse, type NextRequest } from "next/server";
import { watchLives } from "@/lib/watch";

/** Every 5 minutes (Vercel Cron sends Authorization: Bearer $CRON_SECRET). */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ ok: true, message: await watchLives() });
  } catch (e) {
    return NextResponse.json({ ok: false, message: (e as Error).message }, { status: 500 });
  }
}
