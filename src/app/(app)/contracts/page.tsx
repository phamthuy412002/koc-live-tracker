import { connection } from "next/server";
import Link from "next/link";
import { loadCore } from "@/lib/data";
import { contractPaid, contractTotal } from "@/lib/calc";
import { fmtDate, fmtVnd, today } from "@/lib/format";
import { Badge, PageHeader, Stat } from "@/components/ui";

export default async function ContractsPage() {
  await connection(); // dates below are read at request time
  const { kocs, contracts, sessions } = await loadCore();
  const name = new Map(kocs.map((k) => [k.id, k]));
  const now = today();
  const rows = contracts
    .map((c) => {
      const total = contractTotal(c);
      const paid = contractPaid(c);
      const gmv = sessions
        .filter((s) => s.koc_id === c.koc_id && s.gmv != null && s.started_at.slice(0, 10) >= c.start_date && s.started_at.slice(0, 10) <= c.end_date)
        .reduce((t, s) => t + Number(s.gmv), 0);
      return { c, k: name.get(c.koc_id), total, paid, gmv, coms: gmv * (Number(c.coms_pct) + Number(c.ads_pct)) / 100 };
    })
    .sort((a, b) => b.c.start_date.localeCompare(a.c.start_date));
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((t, r) => t + f(r), 0);
  const payments = contracts
    .flatMap((c) => (c.koc_payments ?? []).map((p) => ({ ...p, koc: name.get(c.koc_id)?.name ?? "" })))
    .sort((a, b) => (b.pay_date ?? "").localeCompare(a.pay_date ?? ""));

  return (
    <>
      <PageHeader title="Hợp đồng & thanh toán" sub="Tổng hợp từ hồ sơ KOC. Hoa hồng ước tính = (% hoa hồng + % ads) × GMV lấy từ TikTok Shop." />
      <section aria-label="Tổng hợp" className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
        <Stat label="Tổng giá trị hợp đồng" value={fmtVnd(sum((r) => r.total))} sub={`${rows.length} hợp đồng`} />
        <Stat label="Đã thanh toán" value={fmtVnd(sum((r) => r.paid))} />
        <Stat label="Còn phải trả" value={fmtVnd(sum((r) => r.total - r.paid))} sub="Chưa gồm hoa hồng" />
        <Stat label="Hoa hồng + ads ước tính" value={fmtVnd(sum((r) => r.coms))} sub={`Trên GMV ${fmtVnd(sum((r) => r.gmv))}`} />
      </section>
      <section className="card overflow-hidden" aria-labelledby="ct">
        <h2 id="ct" className="border-b border-line px-5 py-4 text-base font-semibold">Hợp đồng</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-[13px]">
            <thead><tr className="bg-[#fafaf8] text-left text-xs text-muted">
              <th className="px-5 py-2.5 font-medium">KOC</th><th className="px-2.5 font-medium">Thời hạn</th><th className="px-2.5 font-medium">Phí</th><th className="px-2.5 font-medium">Gồm VAT</th><th className="px-2.5 font-medium">Coms / Ads</th><th className="px-2.5 font-medium">Đã trả</th><th className="px-2.5 font-medium">Còn lại</th><th className="px-2.5 font-medium">Hoa hồng ước tính</th><th className="px-5 font-medium">Hồ sơ</th>
            </tr></thead>
            <tbody>
              {rows.map(({ c, k, total, paid, coms }) => (
                <tr key={c.id} className="border-t border-[#eeeeea] align-top">
                  <td className="px-5 py-3 font-semibold"><Link href={`/kocs/${c.koc_id}/edit`} className="hover:underline">{k?.name}</Link></td>
                  <td className="whitespace-nowrap px-2.5 py-3">
                    {fmtDate(c.start_date)} – {fmtDate(c.end_date)}
                    <div className="mt-1">{c.end_date < now ? <Badge>Đã kết thúc</Badge> : c.start_date > now ? <Badge tone="info">Chưa bắt đầu</Badge> : <Badge tone="ok">Đang chạy</Badge>}</div>
                  </td>
                  <td className="px-2.5 py-3">{fmtVnd(c.fee)}{c.fee_type === "monthly" ? " / tháng" : ""}{Number(c.vat_pct) ? ` + VAT ${c.vat_pct}%` : ""}</td>
                  <td className="px-2.5 py-3 font-semibold">{fmtVnd(total)}</td>
                  <td className="px-2.5 py-3">{c.coms_pct}% / {c.ads_pct}%</td>
                  <td className="px-2.5 py-3 text-[#15803d]">{fmtVnd(paid)}</td>
                  <td className="px-2.5 py-3 font-semibold">{fmtVnd(total - paid)}</td>
                  <td className="px-2.5 py-3">{fmtVnd(coms)}</td>
                  <td className="px-5 py-3">{k?.drive_url ? <a className="text-[#1d4ed8]" href={k.drive_url} target="_blank" rel="noreferrer">Drive</a> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card px-5 py-4" aria-labelledby="pay">
        <h2 id="pay" className="mb-2 text-base font-semibold">Lịch sử thanh toán</h2>
        {payments.map((p) => (
          <div key={p.id} className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[#eeeeea] py-2.5 text-[13px]">
            <span className="w-28 text-muted">{fmtDate(p.pay_date)}</span>
            <span className="flex-[1_1_240px]">{p.koc} · {p.label}</span>
            <span className="font-semibold">{fmtVnd(p.amount)}</span>
            {p.paid ? <Badge tone="ok">Đã trả</Badge> : <Badge tone="warn">Chưa trả</Badge>}
          </div>
        ))}
        {!payments.length && <p className="text-muted">Chưa có đợt thanh toán nào. Nhập ở mục 2 trong hồ sơ KOC.</p>}
      </section>
    </>
  );
}
