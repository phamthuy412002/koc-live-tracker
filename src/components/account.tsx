import { requireMember } from "@/lib/data";

/** Signed-in person and sign-out; renders nothing while Google sign-in is off. */
export async function Account() {
  const { me } = await requireMember();
  if (!me.email) return null;
  const label = me.name ?? me.email;
  const initials = label.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <div className="mt-auto border-t border-[#2a2d35] pt-4">
      <div className="flex items-center gap-2.5 px-2">
        {me.avatar ? (
          // Google profile photo; small and remote, so a plain img is enough.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={me.avatar} alt="" width={32} height={32} referrerPolicy="no-referrer" className="h-8 w-8 flex-none rounded-full" />
        ) : (
          <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[#2a2d35] text-xs font-semibold">{initials}</span>
        )}
        <div className="min-w-0 text-xs leading-snug">
          <div className="truncate font-semibold text-white">{label}</div>
          <div className="truncate text-[#9a9a94]">{me.role === "admin" ? "Quản trị viên" : "Thành viên"}</div>
        </div>
      </div>
      <form action="/auth/signout" method="post" className="px-2">
        <button className="mt-3 min-h-9 w-full cursor-pointer rounded-lg border border-[#2a2d35] text-xs font-medium text-[#e7e7e4] hover:bg-[#2a2d35]">Đăng xuất</button>
      </form>
    </div>
  );
}
