import { connection } from "next/server";
import { loadCore } from "@/lib/data";
import { cartMinutes, liveMinutes } from "@/lib/calc";
import { fmtDate, fmtHM, fmtMonth, fmtVnd, monthBounds, monthOf, vnDate, vnTime } from "@/lib/format";
import { Badge, PageHeader } from "@/components/ui";
import { CartMinutesInput, CountedToggle, DeleteSession, ManualSessionForm, SessionTypeSelect } from "@/components/session-controls";

export default async function SessionsPage({ searchParams }: PageProps<"/sessions">) {
  await connection(); // dates below are read at request time
  const sp = await searchParams;
  const ym = typeof sp.m === "string" && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : monthOf();
  const kocFilter = typeof sp.koc === "string" ? sp.koc : "";
  const { from, to } = monthBounds(ym);
  const { kocs, contracts, sessions, settings } = await loadCore(`${from}T00:00:00+07:00`);
  const name = new Map(kocs.map((k) => [k.id, k.name]));
  const rows = sessions.filter((s) => {
    const d = vnDate(s.started_at);
    return d >= from && d < to && (!kocFilter || s.koc_id === kocFilter);
  });
  const months = Array.from({ length: 6 }, (_, i) => {
    const [y, m] = monthOf().split("-").map(Number);
    return new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7);
  });

  return (
    <>
      <PageHeader
        title="Phiên live"
        sub="Tự ghi từ kênh TikTok của KOC mỗi 5 phút, và đổ về từ TikTok Shop mỗi sáng. Bạn gắn loại phiên và chọn có tính vào cam kết hay không."
        actions={
          <form className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="koc">KOC</label>
            <select id="koc" name="koc" defaultValue={kocFilter} className="field min-h-11 w-auto">
              <option value="">Tất cả KOC</option>
              {kocs.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </select>
            <label className="sr-only" htmlFor="m">Tháng</label>
            <select id="m" name="m" defaultValue={ym} className="field min-h-11 w-auto">
              {months.map((x) => <option key={x} value={x}>Tháng {fmtMonth(x)}</option>)}
            </select>
            <button className="btn">Xem</button>
          </form>
        }
      />
      <div className="flex flex-wrap items-start gap-5">
        <section className="card min-w-0 flex-[999_1_640px] overflow-hidden" aria-label="Danh sách phiên">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-[13px]">
              <thead><tr className="bg-[#fafaf8] text-left text-xs text-muted">
                <th className="px-4 py-2.5 font-medium">Ngày · KOC</th><th className="px-2.5 font-medium">Giờ</th><th className="px-2.5 font-medium">Live</th><th className="px-2.5 font-medium">Giỏ</th><th className="px-2.5 font-medium">Phút giỏ nhập tay</th><th className="px-2.5 font-medium">SP · GMV</th><th className="px-2.5 font-medium">Loại phiên</th><th className="px-2.5 font-medium">Cam kết</th><th className="px-4 font-medium">Nguồn</th>
              </tr></thead>
              <tbody>
                {rows.map((s) => {
                  const d = vnDate(s.started_at);
                  const c = contracts.find((x) => x.koc_id === s.koc_id && d >= x.start_date && d <= x.end_date);
                  const flag = !s.koc_id ? "Chưa gán KOC: gán ở trang Kết nối TikTok Shop" : !c ? "Ngoài thời hạn hợp đồng" : "";
                  const live = liveMinutes(s);
                  return (
                    <tr key={s.id} className={`border-t border-[#eeeeea] align-top ${flag ? "bg-[#fffbeb]" : ""}`}>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{s.koc_id ? name.get(s.koc_id) : `@${s.username}`}</div>
                        <div className="mt-0.5 text-xs text-muted">{fmtDate(d)}</div>
                        {flag && <div className="mt-1 text-xs text-[#9a3412]">{flag}</div>}
                        {s.note && <div className="mt-1 text-xs text-muted">{s.note}</div>}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-3">{vnTime(s.started_at)} – {vnTime(s.ended_at)}</td>
                      <td className="px-2.5 py-3 font-semibold">{fmtHM(live)}</td>
                      <td className="px-2.5 py-3 font-semibold text-cart-ink">{fmtHM(cartMinutes(s, settings))}</td>
                      <td className="px-2.5 py-3"><CartMinutesInput id={s.id} value={s.cart_minutes} /></td>
                      <td className="px-2.5 py-3">{s.products_added ?? "—"} · {s.gmv != null ? fmtVnd(s.gmv) : "—"}</td>
                      <td className="px-2.5 py-3"><SessionTypeSelect id={s.id} value={s.session_type} /></td>
                      <td className="px-2.5 py-3"><CountedToggle id={s.id} value={s.counted} /></td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                        <Badge tone={s.source === "api" ? "info" : s.live_now ? "bad" : "neutral"}>{s.source === "api" ? "TikTok Shop" : s.source === "watch" ? (s.live_now ? "Đang live" : "Tự theo dõi") : "Nhập tay"}</Badge>
                        {s.source === "watch" && (
                          <Badge tone={s.brand_match === "a2_title" ? "ok" : "warn"}>{s.brand_match === "a2_title" ? "a2 ✓ tiêu đề" : "Chưa rõ a2"}</Badge>
                        )}
                        {s.proof_url && <a className="mt-1 block text-xs text-[#1d4ed8]" href={s.proof_url} target="_blank" rel="noreferrer">Bằng chứng</a>}
                        {s.source !== "api" && !s.live_now && <DeleteSession id={s.id} />}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!rows.length && <tr><td colSpan={9} className="px-4 py-10 text-center text-muted">Chưa có phiên nào trong tháng {fmtMonth(ym)}.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="border-t border-[#eeeeea] px-4 py-3 text-xs leading-relaxed text-muted">
            Phiên tự theo dõi chỉ tính vào cam kết khi tiêu đề live nhắc a2; phiên khác hiện “Chưa rõ a2” để bạn xem và bật “Tính” nếu đúng là live a2. Giờ giỏ của phiên tự theo dõi = giờ live × tỉ lệ lần kiểm tra thấy phòng có giỏ hàng (TikTok không công khai giỏ của hãng nào). TikTok Shop không trả số phút ghim giỏ của KOC affiliate: phiên có sản phẩm của shop trong giỏ được tính giỏ cả phiên. Nhập số phút giỏ (từ ảnh dashboard KOC gửi) để tính chính xác.
          </p>
        </section>
        <ManualSessionForm kocs={kocs.map((k) => ({ id: k.id, name: k.name }))} defaultKoc={kocFilter || undefined} />
      </div>
    </>
  );
}
