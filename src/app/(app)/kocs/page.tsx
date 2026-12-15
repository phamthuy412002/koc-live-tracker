import { connection } from "next/server";
import Link from "next/link";
import { loadCore } from "@/lib/data";
import { contractElapsed, monthStats, monthStatus } from "@/lib/calc";
import { daysBetween, fmtDate, fmtH, monthOf, today } from "@/lib/format";
import { Badge, PageHeader, Progress } from "@/components/ui";
import { COMMIT_LABEL } from "@/lib/types";

export default async function KocList({ searchParams }: PageProps<"/kocs">) {
  await connection(); // dates below are read at request time
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const filter = typeof sp.f === "string" ? sp.f : "active";
  const ym = monthOf();
  const { kocs, contracts, sessions, settings } = await loadCore(`${ym}-01`);
  const now = today();

  const cards = kocs
    .map((k) => {
      const cs = contracts.filter((c) => c.koc_id === k.id).sort((a, b) => b.start_date.localeCompare(a.start_date));
      const c = cs[0] ?? null;
      const m = monthStats(cs, sessions.filter((s) => s.koc_id === k.id), settings, ym);
      const ended = !c || c.end_date < now;
      const soon = !!c && !ended && daysBetween(now, c.end_date) <= 10;
      const status = ended ? { label: "Đã kết thúc", tone: "neutral" as const } : soon ? { label: "Sắp hết hạn", tone: "warn" as const } : monthStatus(m, ym);
      return { k, c, m, ended, soon, status };
    })
    .filter(({ k }) => !q || k.name.toLowerCase().includes(q) || (k.tiktok_handle ?? "").includes(q.replace("@", "")))
    .filter(({ ended, soon }) => (filter === "active" ? !ended : filter === "soon" ? soon : filter === "ended" ? ended : true));

  return (
    <>
      <PageHeader
        title="KOC / KOL"
        sub={`${kocs.length} người trong hệ thống`}
        actions={
          <>
            <form className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="q">Tìm KOC</label>
              <input id="q" name="q" defaultValue={q} placeholder="Tìm theo tên hoặc @handle" className="field min-h-11 w-64" />
              <label className="sr-only" htmlFor="f">Trạng thái hợp đồng</label>
              <select id="f" name="f" defaultValue={filter} className="field min-h-11 w-auto">
                <option value="active">Đang chạy</option><option value="soon">Sắp hết hạn</option><option value="ended">Đã kết thúc</option><option value="all">Tất cả</option>
              </select>
              <button className="btn">Lọc</button>
            </form>
            <Link href="/kocs/new" className="btn-primary">+ Thêm KOC</Link>
          </>
        }
      />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-4">
        {cards.map(({ k, c, m, status }) => (
          <article key={k.id} className="card flex flex-col gap-3.5 px-5 py-4">
            <div className="flex items-center gap-3">
              <div aria-hidden className="flex h-11 w-11 items-center justify-center rounded-full bg-[#ffedd5] font-bold text-[#9a3412]">
                {k.name.split(" ").map((w) => w[0]).slice(-2).join("").toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold"><Link href={`/kocs/${k.id}`} className="hover:underline">{k.name}</Link></h2>
                <div className="mt-0.5 truncate text-xs text-muted">
                  {k.tiktok_handle ? `@${k.tiktok_handle}` : "Chưa có TikTok handle"} · {m.kinds.map((x) => `${COMMIT_LABEL[x.kind]} ${x.target}/tháng`).join(", ") || "không cam kết live"}
                </div>
              </div>
              <Badge tone={status.tone}>{status.label}</Badge>
            </div>
            {c && (
              <div>
                <div className="flex justify-between text-xs text-muted"><span>{fmtDate(c.start_date)} – {fmtDate(c.end_date)}</span><span>đã qua {Math.round(contractElapsed(c) * 100)}%</span></div>
                <div className="mt-1.5"><Progress value={contractElapsed(c)} /></div>
              </div>
            )}
            <dl className="grid grid-cols-3 gap-2 text-xs text-muted">
              <div><dt>Phiên đạt tháng này</dt><dd className="mt-0.5 text-base font-bold text-ink">{m.qualified} / {m.commitSessions || "—"}</dd></div>
              <div><dt>Giờ live</dt><dd className="mt-0.5 text-base font-bold text-ink">{fmtH(m.liveMin)}</dd></div>
              <div><dt>Giờ giỏ</dt><dd className="mt-0.5 text-base font-bold text-cart-ink">{fmtH(m.cartMin)}</dd></div>
            </dl>
            <div className="flex gap-2 border-t border-[#eeeeea] pt-3 text-[13px]">
              <Link href={`/kocs/${k.id}`} className="btn min-h-10">Xem chi tiết</Link>
              <Link href={`/kocs/${k.id}/edit`} className="inline-flex min-h-10 items-center px-3 text-[#1d4ed8]">Sửa hợp đồng</Link>
            </div>
          </article>
        ))}
      </div>
      {!cards.length && <p className="text-muted">Không có KOC nào khớp bộ lọc.</p>}
    </>
  );
}
