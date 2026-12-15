import { connection } from "next/server";
import Link from "next/link";
import { loadCore, loadSamples } from "@/lib/data";
import { buildAlerts, contractForMonth, contractTotal, monthStats, monthStatus } from "@/lib/calc";
import { daysBetween, fmtDate, fmtH, fmtMonth, fmtVnd, monthBounds, monthOf, pct, today } from "@/lib/format";
import { Badge, HoursBar, PageHeader, Stat } from "@/components/ui";
import { COMMIT_LABEL } from "@/lib/types";
import { Suspense } from "react";
import { LiveNow } from "@/components/live-now";

function shiftMonth(ym: string, d: number) {
  const [y, m] = ym.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + d, 1));
  return t.toISOString().slice(0, 7);
}

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export default async function Dashboard({ searchParams }: PageProps<"/">) {
  await connection(); // dates below are read at request time
  const sp = await searchParams;
  const ym = typeof sp.m === "string" && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : monthOf();
  const { from } = monthBounds(ym);
  const { kocs, contracts, sessions, settings, unmapped } = await loadCore(`${shiftMonth(from, -1)}-01`);
  const samples = await loadSamples();

  const rows = kocs
    .map((k) => {
      const cs = contracts.filter((c) => c.koc_id === k.id);
      const m = monthStats(cs, sessions.filter((s) => s.koc_id === k.id), settings, ym);
      return { k, m, status: monthStatus(m, ym) };
    })
    .filter((r) => r.m.contract);

  const live = rows.reduce((t, r) => t + r.m.liveMin, 0);
  const cart = rows.reduce((t, r) => t + r.m.cartMin, 0);
  const commitKnown = rows.every((r) => r.m.commitMin != null || r.m.commitSessions === 0);
  const commitMin = rows.reduce((t, r) => t + (r.m.commitMin ?? 0), 0);
  const qualified = rows.reduce((t, r) => t + r.m.qualified, 0);
  const commitSessions = rows.reduce((t, r) => t + r.m.commitSessions, 0);
  const monthlyCost = rows.reduce((t, r) => {
    const c = r.m.contract!;
    const months = Math.max(1, Math.round(daysBetween(c.start_date, c.end_date) / 30.44));
    return t + contractTotal(c) / months;
  }, 0);
  const scale = Math.max(60, ...rows.map((r) => Math.max(r.m.liveMin, r.m.commitMin ?? 0)));
  const alerts = buildAlerts({ kocs, contracts, sessions, samples, unmapped, st: settings, ym });

  // Next 7 days from fixed time slots in contracts.
  const base = new Date(`${today()}T00:00:00Z`).getTime();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base + (i + 1) * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const wd = WEEKDAYS[d.getUTCDay()];
    const slots = kocs.flatMap((k) => {
      const c = contractForMonth(contracts.filter((x) => x.koc_id === k.id), iso.slice(0, 7));
      if (!c || iso < c.start_date || iso > c.end_date) return [];
      return (c.koc_commitments ?? [])
        .filter((x) => x.slot && x.kind.startsWith("live") && !(x.days_off ?? "").toLowerCase().includes(wd === "CN" ? "chủ nhật" : `thứ ${d.getUTCDay() + 1}`))
        .map((x) => ({ time: x.slot!, who: `${k.name} · ${COMMIT_LABEL[x.kind]}` }));
    });
    return { label: `${wd} ${fmtDate(iso).slice(0, 5)}`, slots };
  });

  const dot = { bad: "bg-[#dc2626]", warn: "bg-[#d97706]", info: "bg-[#2563eb]" };

  return (
    <>
      <PageHeader
        title={`Tổng quan KOC – tháng ${fmtMonth(ym)}`}
        sub={`Giờ live và giờ gắn giỏ so với cam kết hợp đồng. Hôm nay ${fmtDate(today())}.`}
        actions={
          <>
            <Link className="btn" href={`/?m=${shiftMonth(ym, -1)}`} aria-label="Tháng trước">←</Link>
            <Link className="btn" href={`/?m=${shiftMonth(ym, 1)}`} aria-label="Tháng sau">→</Link>
            <Link className="btn" href="/connect">Đồng bộ TikTok Shop</Link>
            <Link className="btn-primary" href="/kocs/new">+ Thêm KOC</Link>
          </>
        }
      />

      <Suspense fallback={<section className="card px-5 py-4 text-[13px] text-muted">Đang kiểm tra KOC nào đang live…</section>}>
        <LiveNow />
      </Suspense>

      <section aria-label="Chỉ số chính" className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
        <Stat label="Giờ live" value={fmtH(live)} sub={commitKnown ? `Cam kết ${fmtH(commitMin)} · đạt ${pct(live, commitMin)}` : "Có cam kết chưa ghi số giờ mỗi phiên"} />
        <Stat label="Giờ gắn giỏ hàng" value={fmtH(cart)} accent sub={`${pct(cart, live)} thời lượng live`} />
        <Stat label="Phiên live đạt chuẩn" value={`${qualified} / ${commitSessions}`} sub={`Chuẩn: đủ giờ + giỏ ≥ ${Math.round(settings.min_cart_ratio * 100)}%`} />
        <Stat label="KOC có hợp đồng" value={rows.length} sub={`${kocs.length} KOC trong hệ thống`} />
        <Stat label="Chi phí / giờ gắn giỏ" value={cart ? fmtVnd(monthlyCost / (cart / 60)) : "—"} sub="Phí hợp đồng chia theo tháng" />
      </section>

      <div className="flex flex-wrap items-start gap-5">
        <section className="card min-w-0 flex-[999_1_640px] overflow-hidden" aria-labelledby="koc-table">
          <h2 id="koc-table" className="border-b border-line px-5 py-4 text-base font-semibold">KOC theo cam kết</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-[#fafaf8] text-left text-xs text-muted">
                  <th className="px-5 py-2.5 font-medium">KOC</th>
                  <th className="px-3 py-2.5 font-medium">Hợp đồng</th>
                  <th className="px-3 py-2.5 font-medium">Phiên đạt</th>
                  <th className="min-w-56 px-3 py-2.5 font-medium">Giờ live · <span className="text-cart-ink">giờ gắn giỏ</span></th>
                  <th className="px-3 py-2.5 font-medium">Tỉ lệ giỏ</th>
                  <th className="px-5 py-2.5 font-medium">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ k, m, status }) => (
                  <tr key={k.id} className="border-t border-[#eeeeea] align-top">
                    <td className="px-5 py-3.5">
                      <Link href={`/kocs/${k.id}`} className="font-semibold text-ink hover:underline">{k.name}</Link>
                      <div className="mt-0.5 text-xs text-muted">{m.kinds.map((x) => `${COMMIT_LABEL[x.kind]} ${x.target}${x.hoursPerSession ? `×${x.hoursPerSession}h` : ""}`).join(" · ") || "—"}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-[13px]">{fmtDate(m.contract!.start_date)} – {fmtDate(m.contract!.end_date)}</td>
                    <td className="whitespace-nowrap px-3 py-3.5 font-semibold">{m.commitSessions ? `${m.qualified} / ${m.commitSessions}` : `${m.units} phiên`}</td>
                    <td className="px-3 py-3.5">
                      <HoursBar live={m.liveMin} cart={m.cartMin} scale={scale} />
                      <div className="mt-1.5 text-xs text-muted">{fmtH(m.liveMin)} live · {fmtH(m.cartMin)} giỏ{m.commitMin ? ` · cam kết ${fmtH(m.commitMin)}` : ""}</div>
                    </td>
                    <td className="px-3 py-3.5 font-semibold">{pct(m.cartMin, m.liveMin)}</td>
                    <td className="px-5 py-3.5"><Badge tone={status.tone}>{status.label}</Badge></td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr><td colSpan={6} className="px-5 py-10 text-center text-muted">Chưa có KOC nào có hợp đồng trong tháng này.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="card flex flex-[1_1_300px] flex-col gap-3 px-5 py-4" aria-labelledby="alerts">
          <h2 id="alerts" className="text-base font-semibold">Cần xử lý</h2>
          {alerts.map((a, i) => (
            <Link key={i} href={a.href ?? "/"} className="flex gap-2.5 border-t border-[#eeeeea] pt-3 text-ink">
              <span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${dot[a.tone]}`} />
              <span>
                <span className="block text-[13px] font-semibold">{a.title}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted">{a.body}</span>
              </span>
            </Link>
          ))}
          {!alerts.length && <p className="text-muted">Không có việc cần xử lý.</p>}
        </aside>
      </div>

      <section className="card px-5 py-4" aria-labelledby="cal">
        <h2 id="cal" className="text-base font-semibold">Lịch live 7 ngày tới</h2>
        <p className="mt-1 text-xs text-muted">Lấy từ khung giờ cố định trong cam kết. Phiên không có khung giờ cố định không hiện ở đây.</p>
        <div className="mt-3.5 grid grid-cols-[repeat(7,minmax(110px,1fr))] gap-2 overflow-x-auto">
          {days.map((d) => (
            <div key={d.label} className="min-h-24 rounded-lg border border-[#eeeeea] bg-[#fafaf8] p-2.5">
              <div className="text-xs font-medium text-muted">{d.label}</div>
              {d.slots.map((s, i) => (
                <div key={i} className="mt-2 rounded-md bg-[#ffedd5] px-2 py-1.5 text-xs leading-snug">
                  <div className="font-semibold text-[#7c2d12]">{s.time}</div>
                  <div className="text-[#431407]">{s.who}</div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
