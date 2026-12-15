import { NextResponse } from "next/server";
import crypto from "node:crypto";

/** Sends the shop owner to TikTok Shop to authorize this app. TIKTOK_AUTHORIZE_URL comes from the app page in Partner Center. */
export async function GET() {
  const base = process.env.TIKTOK_AUTHORIZE_URL;
  if (!base) return new NextResponse("Thiếu TIKTOK_AUTHORIZE_URL trong .env.local (lấy ở trang app trên Partner Center).", { status: 500 });
  const state = crypto.randomBytes(16).toString("hex");
  const url = new URL(base);
  url.searchParams.set("state", state);
  const res = NextResponse.redirect(url);
  res.cookies.set("tts_state", state, { httpOnly: true, sameSite: "lax", secure: true, maxAge: 900, path: "/" });
  return res;
}
