import type { ReactNode } from "react";

export type Tone = "ok" | "warn" | "bad" | "idle" | "info" | "neutral";

const TONES: Record<Tone, string> = {
  ok: "bg-[#dcfce7] text-[#14532d]",
  warn: "bg-[#fef3c7] text-[#78350f]",
  bad: "bg-[#fee2e2] text-[#7f1d1d]",
  idle: "bg-[#e0e7ff] text-[#1e3a8a]",
  info: "bg-[#e0e7ff] text-[#1e3a8a]",
  neutral: "bg-[#f1f1ee] text-[#3f4249]",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
}

export function PageHeader({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-[26px] font-bold">{title}</h1>
        {sub && <p className="mt-1.5 text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: ReactNode; accent?: boolean }) {
  return (
    <div className="card p-4">
      <div className="text-[13px] text-muted">{label}</div>
      <div className={`mt-1.5 text-[26px] font-bold ${accent ? "text-cart-ink" : ""}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </div>
  );
}

/** Live hours (dark) with cart hours (orange) on top, against a scale. */
export function HoursBar({ live, cart, scale }: { live: number; cart: number; scale: number }) {
  const w = (v: number) => `${Math.min(100, scale ? (v / scale) * 100 : 0)}%`;
  return (
    <div className="relative h-2.5 overflow-hidden rounded-full bg-[#eeeeea]" role="img" aria-label="Giờ live và giờ gắn giỏ">
      <div className="absolute inset-y-0 left-0 rounded-full bg-live" style={{ width: w(live) }} />
      <div className="absolute inset-y-0 left-0 rounded-full bg-cart" style={{ width: w(cart) }} />
    </div>
  );
}

export function Progress({ value, color = "#334155" }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-[#eeeeea]">
      <div className="h-full" style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`, background: color }} />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-5 py-10 text-center text-muted">{children}</div>;
}
