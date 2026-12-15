import { NextResponse, type NextRequest } from "next/server";
import { diagnosePending } from "@/lib/shop-connect";
import { rawGet } from "@/lib/tiktok";

/** Raw TikTok answers for the kept token (Bearer CRON_SECRET). Returns no tokens. */
export async function GET(request: NextRequest) {
  if (request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new NextResponse("Unauthorized", { status: 401 });
  try {
    // ?probe=1: signature check without a real token (a bad signature and a bad token give different codes).
    if (request.nextUrl.searchParams.get("probe")) return NextResponse.json(await rawGet("/authorization/202309/shops", "probe-invalid-token"));
    return NextResponse.json(await diagnosePending());
  } catch (e) {
    return NextResponse.json({ ok: false, message: (e as Error).message });
  }
}
