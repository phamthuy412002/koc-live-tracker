import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember, DEFAULT_SETTINGS } from "@/lib/data";
import { cartMinutes, contractElapsed, contractPaid, contractTotal, liveMinutes, monthStats } from "@/lib/calc";
import { fmtDate, fmtH, fmtHM, fmtMonth, fmtVnd, pct, today, vnDate, vnTime } from "@/lib/format";
import { Badge, HoursBar, Progress } from "@/components/ui";
import { COMMIT_LABEL, SESSION_LABEL, type ContentItem, type Contract, type Koc, type Sample, type Session, type Settings } from "@/lib/types";

function monthsOf(c: Contract): string[] {
  const out: string[] = [];
  let ym = c.start_date.slice(0, 7);
  while (ym <= c.end_date.slice(0, 7) && out.length < 24) {
    out.push(ym);
    const [y, m] = ym.split("-").map(Number);
    ym = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  }
  return out;
}

export default async function KocDetail({ params }: PageProps<"/kocs/[id]">) {
  await connection(); // dates below are read at request time
  const { id } = await params;
  const { supabase } = await requireMember();
  const [k, cs, ss, sm, ct, st] = await Promise.all([
    supabase.from("koc_kocs").select("*").eq("id", id).maybeSingle(),
    supabase.from("koc_contracts").select("*, koc_payments(*), koc_commitments(*)").eq("koc_id", id).order("start_date", { ascending: false }),
    supabase.from("koc_sessions").select("*").eq("koc_id", id).order("started_at", { ascending: false }).limit(500),
    supabase.from("koc_samples").select("*").eq("koc_id", id),
    supabase.from("koc_content").select("*").eq("koc_id", id),
    supabase.from("koc_settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (!k.data) notFound();
  const koc = k.data as Koc;
  const contracts = (cs.data ?? []) as Contract[];
  const sessions = (ss.data ?? []) as Session[];
  const samples = (sm.data ?? []) as Sample[];
  const content = (ct.data ?? []) as ContentItem[];
  const settings = { ...DEFAULT_SETTINGS, ...(st.data ?? {}) } as Settings;
  const c = contracts[0] ?? null;
  const total = c ? contractTotal(c) : 0;
  const paid = c ? contractPaid(c) : 0;
  const months = c ? monthsOf(c) : [];
  const perMonth = months.map((ym) => ({ ym, m: monthStats(contracts, sessions, settings, ym) }));
  const liveKinds = [...new Set(perMonth.flatMap((x) => x.m.kinds.map((k) => k.kind)))];
  const otherCommits = (c?.koc_commitments ?? []).filter((x) => !x.kind.startsWith("live"));
  const toReturn = samples.filter((s) => s.must_return && !s.returned_at);
  const initials = koc.name.split(" ").map((w) => w[0]).slice(-2).join("").toUpperCase();
  const now = today();

  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-5">
      <Link href="/kocs" className="text-[13px] text-[#1d4ed8]">← KOC / KOL</Link>

      <header className="card flex flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div className="flex items-center gap-4">
          <div aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full bg-[#ffedd5] text-xl font-bold text-[#9a3412]">{initials}</div>
          <div>
            <h1 className="text-2xl font-bold">{koc.name}</h1>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
              <Badge>{koc.tiktok_handle ? `TikTok: @${koc.tiktok_handle}` : "Chưa có TikTok handle"}</Badge>
              <Badge>{koc.kind}</Badge>
              {koc.owner && <Badge>Phụ trách: {koc.owner}</Badge>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {koc.drive_url && <a className="btn" href={koc.drive_url} target="_blank" rel="noreferrer">Hợp đồng &amp; mẫu (Drive)</a>}
          <Link className="btn" href={`/kocs/${id}/edit`}>Sửa hợp đồng</Link>
          <Link className="btn-primary" href={`/sessions?koc=${id}#manual`}>+ Nhập phiên thủ công</Link>
        </div>
      </header>

      {koc.notes && <p className="card px-5 py-3 text-[13px] leading-relaxed text-[#3f4249]">{koc.notes}</p>}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-4">
        <section className="card px-5 py-4">
          <h2 className="mb-3 text-[15px] font-semibold">Hợp đồng</h2>
          {c ? (
            <>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
                <dt className="text-muted">Hiệu lực</dt><dd className="text-right">{fmtDate(c.start_date)} – {fmtDate(c.end_date)}</dd>
                <dt className="text-muted">Phí</dt><dd className="text-right">{fmtVnd(c.fee)}{c.fee_type === "monthly" ? " / tháng" : ""}{Number(c.vat_pct) ? ` + VAT ${c.vat_pct}%` : ""}</dd>
                <dt className="text-muted">Tổng gồm VAT</dt><dd className="text-right font-semibold">{fmtVnd(total)}</dd>
                <dt className="text-muted">Hoa hồng / Ads</dt><dd className="text-right">{c.coms_pct}% / {c.ads_pct}%</dd>
                <dt className="text-muted">Đã trả</dt><dd className="text-right text-[#15803d]">{fmtVnd(paid)}</dd>
                <dt className="text-muted">Còn lại</dt><dd className="text-right font-semibold">{fmtVnd(total - paid)}</dd>
              </dl>
              <div className="mt-3.5"><Progress value={total ? paid / total : 0} color="#16a34a" /></div>
              <div className="mt-1.5 text-xs text-muted">Đã thanh toán {pct(paid, total)} · hợp đồng đã qua {Math.round(contractElapsed(c) * 100)}%</div>
            </>
          ) : (
            <p className="text-muted">Chưa có hợp đồng. <Link href={`/kocs/${id}/edit`} className="text-[#1d4ed8]">Thêm hợp đồng</Link></p>
          )}
        </section>

        <section className="card px-5 py-4">
          <h2 className="mb-3 text-[15px] font-semibold">Cam kết theo tháng</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13px]">
              <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium">Hạng mục</th>{months.map((ym) => <th key={ym} className="px-1.5 font-medium">T{fmtMonth(ym).slice(0, 2)}</th>)}</tr></thead>
              <tbody>
                {liveKinds.map((kind) => (
                  <tr key={kind} className="border-t border-[#eeeeea]">
                    <td className="py-2.5">{COMMIT_LABEL[kind]}</td>
                    {perMonth.map(({ ym, m }) => {
                      const x = m.kinds.find((y) => y.kind === kind);
                      const future = `${ym}-01` > now;
                      const ok = x && x.done >= x.target;
                      return <td key={ym} className={`px-1.5 py-2.5 font-semibold ${future ? "text-muted font-normal" : ok ? "text-[#14532d]" : "text-[#b91c1c]"}`}>{x ? `${x.done}/${x.target}` : "—"}</td>;
                    })}
                  </tr>
                ))}
                {otherCommits.map((x) => {
                  const done = content.filter((y) => (x.kind === "post" ? y.kind.includes("post") : !y.kind.includes("post"))).length;
                  return (
                    <tr key={x.id} className="border-t border-[#eeeeea]">
                      <td className="py-2.5">{x.note || COMMIT_LABEL[x.kind]}</td>
                      <td colSpan={months.length} className="px-1.5 py-2.5">{x.qty ? `${x.qty} ${x.per === "month" ? "/ tháng" : "cả HĐ"} · đã đăng ${done}` : "Số lượng chưa ghi"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card px-5 py-4">
          <h2 className="mb-3 text-[15px] font-semibold">Mẫu sản phẩm</h2>
          <p className="text-[13px]">{samples.length} loại đã gửi · {toReturn.length} loại cần thu về</p>
          {[...new Set(toReturn.map((s) => s.batch ?? ""))].map((b) => {
            const list = toReturn.filter((s) => (s.batch ?? "") === b);
            return (
              <div key={b} className="mt-2.5 flex justify-between gap-2 text-[13px]">
                <span>{b || "Không ghi đợt"} · {list.length} loại</span>
                <span className={`whitespace-nowrap ${list[0].due_date ? "font-semibold text-[#9a3412]" : "text-muted"}`}>{list[0].due_date ? `Hạn ${fmtDate(list[0].due_date)}` : "Chưa có hạn"}</span>
              </div>
            );
          })}
          <Link href="/samples" className="btn mt-3.5 min-h-10 text-[13px]">Mở checklist đối chiếu</Link>
        </section>
      </div>

      <section className="card overflow-hidden" aria-labelledby="ds">
        <h2 id="ds" className="border-b border-line px-6 py-4 text-base font-semibold">Phiên live ({sessions.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-[13px]">
            <thead><tr className="bg-[#fafaf8] text-left text-xs text-muted">
              <th className="px-6 py-2.5 font-medium">Ngày</th><th className="px-3 font-medium">Loại</th><th className="px-3 font-medium">Giờ</th><th className="min-w-48 px-3 font-medium">Live · giỏ</th><th className="px-3 font-medium">SP giỏ</th><th className="px-3 font-medium">GMV</th><th className="px-6 font-medium">Nguồn</th>
            </tr></thead>
            <tbody>
              {sessions.map((s) => {
                const live = liveMinutes(s);
                const cart = cartMinutes(s, settings);
                return (
                  <tr key={s.id} className="border-t border-[#eeeeea]">
                    <td className="px-6 py-3 font-semibold">{fmtDate(vnDate(s.started_at))}{!s.counted && <span className="ml-2 text-xs font-normal text-muted">không tính</span>}</td>
                    <td className="px-3 py-3">{SESSION_LABEL[s.session_type]}</td>
                    <td className="whitespace-nowrap px-3 py-3">{vnTime(s.started_at)} – {vnTime(s.ended_at)}</td>
                    <td className="px-3 py-3"><HoursBar live={live} cart={cart} scale={Math.max(live, 60)} /><div className="mt-1 text-xs text-muted">{fmtHM(live)} · giỏ {fmtHM(cart)} ({pct(cart, live)})</div></td>
                    <td className="px-3 py-3">{s.products_added ?? "—"}</td>
                    <td className="px-3 py-3">{s.gmv != null ? fmtVnd(s.gmv) : "—"}</td>
                    <td className="px-6 py-3"><Badge tone={s.source === "api" ? "info" : s.live_now ? "bad" : "neutral"}>{s.source === "api" ? "TikTok Shop" : s.source === "watch" ? (s.live_now ? "Đang live" : "Tự theo dõi") : "Nhập tay"}</Badge>{s.source === "watch" && s.brand_match !== "a2_title" && <span className="ml-1"><Badge tone="warn">Chưa rõ a2</Badge></span>}</td>
                  </tr>
                );
              })}
              {!sessions.length && <tr><td colSpan={7} className="px-6 py-10 text-center text-muted">Chưa có phiên nào. Phiên sẽ tự về khi kết nối TikTok Shop, hoặc nhập tay.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-xs text-muted">Tổng {fmtH(sessions.reduce((t, s) => t + liveMinutes(s), 0))} live từ trước tới nay.</p>
    </div>
  );
}
