import { NextResponse, type NextRequest } from "next/server";
import { retryPending } from "@/lib/shop-connect";

/** Retries reading the authorized shops with the kept token. Bearer CRON_SECRET; returns no tokens. */
export async function GET(request: NextRequest) {
  if (request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new NextResponse("Unauthorized", { status: 401 });
  try {
    return NextResponse.json(await retryPending());
  } catch (e) {
    return NextResponse.json({ ok: false, message: (e as Error).message });
  }
}
