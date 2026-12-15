"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";

const LINKS = [
  { href: "/", label: "Tổng quan" },
  { href: "/kocs", label: "KOC / KOL" },
  { href: "/sessions", label: "Phiên live" },
  { href: "/contracts", label: "Hợp đồng & thanh toán" },
  { href: "/samples", label: "Mẫu sản phẩm" },
  { href: "/content", label: "Video & nội dung" },
];

export function Sidebar({ account, showMembers }: { account?: ReactNode; showMembers?: boolean }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const cls = (href: string) =>
    `flex min-h-10 items-center rounded-lg px-3 ${active(href) ? "bg-[#2a2d35] text-white" : "text-[#c9c9c4] hover:text-white"}`;
  return (
    <nav aria-label="Menu chính" className="flex flex-[1_1_220px] flex-col gap-1 bg-ink px-4 py-6 text-[#e7e7e4] md:sticky md:top-0 md:h-screen md:max-w-60 md:overflow-y-auto">
      <div className="flex items-center gap-2.5 px-2 pb-6">
        <Logo />
        <div className="text-base font-bold">KOC Live Tracker</div>
      </div>
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={cls(l.href)}>
          {l.label}
        </Link>
      ))}
      <Link href="/connect" className={`mt-4 ${cls("/connect")}`}>
        Kết nối TikTok Shop
      </Link>
      {showMembers && (
        <Link href="/members" className={cls("/members")}>
          Thành viên
        </Link>
      )}
      {account}
    </nav>
  );
}
