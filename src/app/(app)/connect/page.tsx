import { revalidatePath } from "next/cache";
import { loadCore, requireMember } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncTikTok } from "@/lib/sync";
import { tiktokConfigured } from "@/lib/tiktok";
import { PENDING, retryPending } from "@/lib/shop-connect";
import { redirect } from "next/navigation";
import { fmtDate, vnDate, vnTime } from "@/lib/format";
import { Badge, PageHeader } from "@/components/ui";
import { saveSettings } from "../actions";
import { AccountSelect } from "@/components/account-select";

async function syncNow() {
  "use server";
  await requireMember();
  try {
    await syncTikTok(7);
  } catch (e) {
    await createAdminClient().from("koc_sync_logs").insert({ ok: false, message: (e as Error).message });
  }
  revalidatePath("/", "layout");
}

async function retryShops() {
  "use server";
  await requireMember();
  let r: { ok: boolean; message: string };
  try {
    r = await retryPending();
  } catch (e) {
    r = { ok: false, message: (e as Error).message };
  }
  revalidatePath("/", "layout");
  redirect(r.ok ? "/connect?ok=1" : `/connect?error=${encodeURIComponent(r.message)}`);
}

export default async function ConnectPage({ searchParams }: PageProps<"/connect">) {
  const sp = await searchParams;
  const { supabase, kocs, settings } = await loadCore("2100-01-01");
  const admin = createAdminClient();
  const [shops, accounts, logs] = await Promise.all([
    admin.from("koc_shop_connections").select("shop_id, shop_name, region, access_expires_at, refresh_expires_at, updated_at"),
    supabase.from("koc_tiktok_accounts").select("*").order("last_seen_at", { ascending: false, nullsFirst: false }),
    supabase.from("koc_sync_logs").select("*").order("at", { ascending: false }).limit(15),
  ]);
  const configured = tiktokConfigured();
  const shopList = (shops.data ?? []).filter((s) => s.shop_id !== PENDING);
  const pending = (shops.data ?? []).find((s) => s.shop_id === PENDING);

  return (
    <div className="flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        title="Kết nối TikTok Shop"
        sub="Dữ liệu phiên live lấy từ TikTok Shop Partner API của shop. Mỗi sáng hệ thống kéo phiên live 7 ngày gần nhất, rồi tự khớp vào đúng KOC."
      />
      {sp.ok && <p className="rounded-lg bg-[#dcfce7] p-3 text-[13px] text-[#14532d]">Đã cấp quyền shop thành công.</p>}
      {sp.error && <p className="rounded-lg bg-[#fee2e2] p-3 text-[13px] text-[#7f1d1d]">{String(sp.error)}</p>}

      <section className="card flex flex-wrap items-center justify-between gap-5 px-6 py-5">
        <div>
          {shopList.length ? (
            shopList.map((s) => (
              <div key={s.shop_id}>
                <h2 className="text-base font-semibold">{s.shop_name} · {s.region}</h2>
                <div className="mt-1 text-[13px] text-muted">
                  Cập nhật {fmtDate(vnDate(s.updated_at))} {vnTime(s.updated_at)} · token gia hạn được tới {s.refresh_expires_at ? fmtDate(vnDate(s.refresh_expires_at)) : "—"}
                </div>
              </div>
            ))
          ) : (
            <>
              <h2 className="text-base font-semibold">{pending ? "Đã cấp quyền, chưa đọc được shop" : "Chưa kết nối shop"}</h2>
              {pending && (
                <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-muted">
                  Đã giữ token của {pending.shop_name ?? "tài khoản vừa cấp quyền"} lúc {vnTime(pending.updated_at)} {fmtDate(vnDate(pending.updated_at))}. Sửa quyền app trên Partner Center xong thì bấm Thử lại, không cần cấp quyền lại.
                </p>
              )}
              {!pending && <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-muted">
                {configured
                  ? "Bấm Cấp quyền shop, đăng nhập Seller Center bằng tài khoản chủ shop và đồng ý."
                  : "Cần tạo app trên TikTok Shop Partner Center, rồi điền TIKTOK_APP_KEY, TIKTOK_APP_SECRET và TIKTOK_AUTHORIZE_URL vào cấu hình."}
              </p>}
            </>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {shopList.length > 0 && (
            <form action={syncNow}><button className="btn-primary">Đồng bộ ngay</button></form>
          )}
          {pending && <form action={retryShops}><button className="btn-primary">Thử lại</button></form>}
          {configured && <a className="btn" href="/api/tiktok/authorize">{shopList.length ? "Cấp quyền lại" : "Cấp quyền shop"}</a>}
        </div>
      </section>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-4">
        <section className="card px-5 py-4">
          <h2 className="mb-3 text-[15px] font-semibold">Dữ liệu lấy từ API</h2>
          <table className="w-full border-collapse text-[13px]">
            <tbody>
              {[
                ["Danh sách phiên live (KOC affiliate và tài khoản shop)", "Shop LIVE Performance List"],
                ["Giờ bắt đầu, kết thúc → giờ live", "start_time, end_time"],
                ["Số sản phẩm gắn giỏ", "products_added"],
                ["GMV, lượt xem", "sales / interaction"],
              ].map(([a, b]) => (
                <tr key={a} className="border-t border-[#eeeeea]"><td className="py-2 pr-2">{a}</td><td className="py-2 text-right text-muted">{b}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs leading-relaxed text-muted">Dữ liệu có sau 1 ngày. API không trả số phút ghim giỏ của KOC affiliate, nên giờ gắn giỏ = cả phiên khi có sản phẩm của shop trong giỏ, trừ khi bạn nhập số phút ở trang Phiên live.</p>
        </section>

        <form action={saveSettings} className="card flex flex-col gap-3.5 px-5 py-4">
          <h2 className="text-[15px] font-semibold">Quy tắc tính</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="label">Phiên đạt chuẩn khi tỉ lệ giỏ ≥ (%)<input name="min_cart_ratio" className="field" defaultValue={Math.round(settings.min_cart_ratio * 100)} /></label>
            <label className="label">Bỏ qua phiên ngắn hơn (phút)<input name="min_session_minutes" className="field" defaultValue={settings.min_session_minutes} /></label>
          </div>
          <label className="flex items-center gap-2.5 text-[13px]"><input type="checkbox" name="merge_same_day" defaultChecked={settings.merge_same_day} />Ghép các phiên trong một ngày thành một phiên (với cam kết có ghi &quot;cho ghép giờ&quot;)</label>
          <label className="flex items-center gap-2.5 text-[13px]"><input type="checkbox" name="exclude_outside_contract" defaultChecked={settings.exclude_outside_contract} />Không tính phiên ngoài thời hạn hợp đồng</label>
          <input type="hidden" name="cart_rule" value="manual_first" />
          <button className="btn self-start">Lưu quy tắc</button>
        </form>
      </div>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4">
          <h2 className="text-[15px] font-semibold">Khớp tài khoản TikTok với KOC</h2>
          <span className="text-xs text-muted">Tự khớp theo TikTok handle trong hồ sơ KOC</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead><tr className="bg-[#fafaf8] text-left text-xs text-muted"><th className="px-5 py-2.5 font-medium">Username từ TikTok</th><th className="px-3 font-medium">Thấy lần cuối</th><th className="px-3 font-medium">KOC</th><th className="px-5 font-medium">Trạng thái</th></tr></thead>
            <tbody>
              {(accounts.data ?? []).map((a) => (
                <tr key={a.username} className="border-t border-[#eeeeea]">
                  <td className="px-5 py-2.5 font-medium">@{a.username}</td>
                  <td className="px-3 py-2.5 text-muted">{a.last_seen_at ? fmtDate(vnDate(a.last_seen_at)) : "—"}</td>
                  <td className="px-3 py-2.5"><AccountSelect username={a.username} value={a.ignored ? "skip" : a.koc_id ?? ""} kocs={kocs.map((k) => ({ id: k.id, name: k.name }))} /></td>
                  <td className="px-5 py-2.5">{a.ignored ? <Badge>Bỏ qua</Badge> : a.koc_id ? <Badge tone="ok">Đã khớp</Badge> : <Badge tone="bad">Chưa gán</Badge>}</td>
                </tr>
              ))}
              {!accounts.data?.length && <tr><td colSpan={4} className="px-5 py-8 text-center text-muted">Chưa có tài khoản nào. Danh sách hiện sau lần đồng bộ đầu tiên.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>


      <section className="card px-5 py-4">
        <h2 className="mb-2 text-[15px] font-semibold">Nhật ký đồng bộ</h2>
        {(logs.data ?? []).map((l) => (
          <div key={l.id} className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[#eeeeea] py-2 text-[13px]">
            <span className="w-32 text-muted">{fmtDate(vnDate(l.at))} {vnTime(l.at)}</span>
            <span className={`flex-[1_1_300px] ${l.ok ? "" : "text-[#b91c1c]"}`}>{l.message}</span>
          </div>
        ))}
        {!logs.data?.length && <p className="text-muted">Chưa có lần đồng bộ nào.</p>}
      </section>
    </div>
  );
}
