import { checkLive, mentionsA2, nowSec } from "@/lib/live";
import { requireMember } from "@/lib/data";
import { HandleInput } from "@/components/handle-input";
import { AutoRefresh } from "@/components/auto-refresh";

function since(startedAt: number, now: number) {
  const m = Math.max(0, Math.round((now - startedAt) / 60));
  return m < 60 ? `${m} phút` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}p`;
}
function clock(sec: number) {
  return new Date(sec * 1000).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" });
}

/** KOCs live on TikTok right now, checked from their public channels; refreshes every minute. */
export async function LiveNow() {
  const { supabase } = await requireMember();
  const { data } = await supabase.from("koc_kocs").select("id, name, tiktok_handle").order("name");
  const kocs = data ?? [];
  const withHandle = kocs.filter((k) => k.tiktok_handle);
  const missing = kocs.filter((k) => !k.tiktok_handle);
  const statuses = await Promise.all(withHandle.map((k) => checkLive(k.tiktok_handle!)));
  const now = nowSec();
  const rows = withHandle.map((k, i) => ({ k, s: statuses[i]! }));
  const live = rows.filter((r) => r.s.live).sort((a, b) => (a.s.startedAt ?? 0) - (b.s.startedAt ?? 0));
  const off = rows.filter((r) => !r.s.live);
  const checkedAt = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" });

  return (
    <section className="card px-5 py-4" aria-labelledby="live-now">
      <AutoRefresh seconds={60} />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="live-now" className="flex items-center gap-2 text-base font-semibold">
          <span className={`h-2.5 w-2.5 rounded-full ${live.length ? "animate-pulse bg-[#dc2626]" : "bg-[#d6d6d0]"}`} aria-hidden="true" />
          Đang live trên TikTok {live.length > 0 && <span className="text-[#dc2626]">· {live.length}</span>}
        </h2>
        <span className="text-xs text-muted">Kiểm tra lúc {checkedAt}, tự cập nhật mỗi phút</span>
      </div>

      {live.length > 0 ? (
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">
          {live.map(({ k, s }) => (
            <li key={k.id} className="flex items-center gap-3 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3">
              {s.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.avatar} alt="" width={44} height={44} referrerPolicy="no-referrer" className="h-11 w-11 flex-none rounded-full ring-2 ring-[#dc2626]" />
              ) : (
                <span className="h-11 w-11 flex-none rounded-full bg-[#fecaca]" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-[#dc2626] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white">LIVE</span>
                  <span className="truncate font-semibold">{k.name}</span>
                  {mentionsA2(s.title) ? (
                    <span className="flex-none rounded bg-[#dcfce7] px-1.5 py-0.5 text-[10px] font-semibold text-[#14532d]">a2</span>
                  ) : (
                    <span className="flex-none rounded bg-[#fef3c7] px-1.5 py-0.5 text-[10px] font-semibold text-[#78350f]" title="Tiêu đề không nhắc a2, phiên này chưa được tính">Chưa rõ a2</span>
                  )}
                </div>
                <div className="mt-0.5 truncate text-xs text-[#7f1d1d]">{s.title || `@${k.tiktok_handle}`}</div>
                <div className="mt-0.5 text-xs text-muted">
                  {s.startedAt ? `Từ ${clock(s.startedAt)} · ${since(s.startedAt, now)}` : "Đang live"}
                  {s.viewers != null && ` · ${s.viewers.toLocaleString("vi-VN")} người xem`}
                </div>
              </div>
              <a className="btn min-h-9 flex-none px-3 text-xs" href={`https://www.tiktok.com/@${k.tiktok_handle}/live`} target="_blank" rel="noreferrer">
                Xem
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13px] text-muted">{withHandle.length ? "Chưa KOC nào đang live." : "Thêm TikTok ID cho KOC bên dưới để theo dõi."}</p>
      )}

      {off.length > 0 && (
        <p className="mt-3 text-xs text-muted">
          Không live:{" "}
          {off.map(({ k, s }, i) => (
            <span key={k.id}>
              {i > 0 && ", "}
              {k.name}
              {s.error === "not_found" && <span className="text-[#b91c1c]"> (sai TikTok ID @{k.tiktok_handle})</span>}
              {(s.error === "blocked" || s.error === "failed") && <span className="text-[#b45309]"> (chưa kiểm tra được)</span>}
            </span>
          ))}
        </p>
      )}

      {missing.length > 0 && (
        <div className="mt-4 border-t border-[#eeeeea] pt-3">
          <p className="text-xs font-medium text-muted">Chưa có TikTok ID, chưa theo dõi được:</p>
          <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-2">
            {missing.map((k) => <HandleInput key={k.id} id={k.id} name={k.name} />)}
          </div>
        </div>
      )}
    </section>
  );
}
