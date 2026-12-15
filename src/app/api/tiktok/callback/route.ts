import { NextResponse, type NextRequest } from "next/server";
import { exchangeCode } from "@/lib/tiktok";
import { connectWithToken } from "@/lib/shop-connect";

/** TikTok Shop redirects here after the shop owner authorizes the app (set this URL as the app's redirect URL). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const back = (q: string) => NextResponse.redirect(`${origin}/connect?${q}`);
  if (!code) return back("error=" + encodeURIComponent("TikTok không trả mã cấp quyền"));
  const expected = request.cookies.get("tts_state")?.value;
  if (!expected || expected !== state) return back("error=" + encodeURIComponent("Phiên cấp quyền không hợp lệ hoặc đã hết hạn (15 phút). Bấm Cấp quyền shop lại từ trang này."));
  try {
    const r = await connectWithToken(await exchangeCode(code));
    const res = back(r.ok ? "ok=1" : "error=" + encodeURIComponent(r.message));
    res.cookies.delete("tts_state");
    return res;
  } catch (e) {
    return back("error=" + encodeURIComponent((e as Error).message));
  }
}
