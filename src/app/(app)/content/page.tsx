import { connection } from "next/server";
import { loadContent, loadCore } from "@/lib/data";
import { contractForMonth } from "@/lib/calc";
import { fmtDate, monthOf } from "@/lib/format";
import { Badge, PageHeader, Progress } from "@/components/ui";
import { COMMIT_LABEL } from "@/lib/types";
import { AddContentForm, DeleteContent } from "@/components/content-controls";

export default async function ContentPage() {
  await connection(); // dates below are read at request time
  const [{ kocs, contracts }, items] = await Promise.all([loadCore(), loadContent()]);
  const ym = monthOf();
  const rows = kocs.flatMap((k) => {
    const cs = contracts.filter((c) => c.koc_id === k.id);
    const c = contractForMonth(cs, ym) ?? cs.sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
    const commits = (c?.koc_commitments ?? []).filter((x) => !x.kind.startsWith("live"));
    const mine = items.filter((i) => i.koc_id === k.id && (!c || ((i.posted_at ?? "") >= c.start_date && (i.posted_at ?? "") <= c.end_date)));
    if (!commits.length) return mine.length ? [{ k, label: "Không có cam kết", target: 0, done: mine.length }] : [];
    return commits.map((x) => {
      const isPost = x.kind === "post";
      const done = mine.filter((i) => i.kind.toLowerCase().includes("post") === isPost).length;
      const months = c ? Math.max(1, Math.round((new Date(c.end_date).getTime() - new Date(c.start_date).getTime()) / 86400000 / 30.44)) : 1;
      return { k, label: x.note || COMMIT_LABEL[x.kind], target: x.per === "month" ? Number(x.qty) * months : Number(x.qty), done };
    });
  });
  const name = new Map(kocs.map((k) => [k.id, k.name]));

  return (
    <>
      <PageHeader title="Video & nội dung" sub="Theo dõi video và bài post KOC đã đăng so với cam kết. Dán link khi KOC đăng." />
      <AddContentForm kocs={kocs.map((k) => ({ id: k.id, name: k.name }))} />
      <section className="card overflow-hidden" aria-labelledby="tr">
        <h2 id="tr" className="border-b border-line px-5 py-4 text-base font-semibold">Tiến độ theo cam kết</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-[13px]">
            <thead><tr className="bg-[#fafaf8] text-left text-xs text-muted"><th className="px-5 py-2.5 font-medium">KOC</th><th className="px-2.5 font-medium">Hạng mục</th><th className="px-2.5 font-medium">Cam kết cả HĐ</th><th className="min-w-44 px-2.5 font-medium">Đã đăng</th><th className="px-5 font-medium">Trạng thái</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-[#eeeeea]">
                  <td className="px-5 py-3 font-semibold">{r.k.name}</td>
                  <td className="px-2.5 py-3">{r.label}</td>
                  <td className="px-2.5 py-3">{r.target || "Chưa ghi số lượng"}</td>
                  <td className="px-2.5 py-3"><Progress value={r.target ? r.done / r.target : 0} /><div className="mt-1 text-xs text-muted">{r.done}{r.target ? ` / ${r.target}` : ""}</div></td>
                  <td className="px-5 py-3">{!r.target ? <Badge>Theo dõi</Badge> : r.done >= r.target ? <Badge tone="ok">Đủ</Badge> : r.done ? <Badge tone="warn">Đang đăng</Badge> : <Badge tone="bad">Chưa có link</Badge>}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={5} className="px-5 py-10 text-center text-muted">Chưa có cam kết video hay bài post nào.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card px-5 py-4" aria-labelledby="ls">
        <h2 id="ls" className="mb-2 text-base font-semibold">Link đã đăng ({items.length})</h2>
        {items.map((i) => (
          <div key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#eeeeea] py-2.5 text-[13px]">
            <span className="w-24 text-muted">{fmtDate(i.posted_at)}</span>
            <span className="w-32 font-medium">{name.get(i.koc_id)}</span>
            <span className="w-28">{i.kind}</span>
            <a className="min-w-0 flex-1 truncate text-[#1d4ed8]" href={i.url} target="_blank" rel="noreferrer">{i.url}</a>
            <DeleteContent id={i.id} />
          </div>
        ))}
      </section>
    </>
  );
}
