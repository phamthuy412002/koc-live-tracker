import { notFound } from "next/navigation";
import { AUTH_MODE, AUTH_ON, requireMember } from "@/lib/data";
import { fmtDate, vnDate, vnTime } from "@/lib/format";
import { Badge, PageHeader } from "@/components/ui";
import { AddMemberForm, RemoveMember, ResetPassword, RoleSelect } from "@/components/member-controls";

type Member = { email: string; role: "admin" | "member"; name: string | null; avatar_url: string | null; invited_by: string | null; last_sign_in_at: string | null; created_at: string };

export default async function MembersPage() {
  if (!AUTH_ON) notFound();
  const { supabase, me, isAdmin } = await requireMember();
  const { data } = await supabase.from("koc_members").select("*").order("role").order("email");
  const members = (data ?? []) as Member[];
  const passwords = AUTH_MODE === "password";

  return (
    <div className="flex max-w-[1000px] flex-col gap-5">
      <PageHeader
        title="Thành viên"
        sub={
          passwords
            ? "Chỉ những tài khoản trong danh sách này đăng nhập được. Quản trị viên cấp tài khoản, đổi quyền, đặt lại mật khẩu và gỡ thành viên."
            : "Chỉ những email trong danh sách này đăng nhập được bằng Google. Quản trị viên mời, đổi quyền và gỡ thành viên."
        }
      />

      {isAdmin && (
        <section className="card px-5 py-4" aria-labelledby="invite">
          <h2 id="invite" className="mb-3 text-[15px] font-semibold">{passwords ? "Cấp tài khoản" : "Mời thành viên"}</h2>
          <AddMemberForm withPassword={passwords} />
          <p className="mt-3 text-xs text-muted">
            {passwords
              ? "Gửi cho người đó link web, email và mật khẩu này. Cấp lại cho email đã có thì mật khẩu được thay mới."
              : "Người được mời vào link web, bấm Tiếp tục với Google bằng đúng email này. Không cần gửi mật khẩu."}
          </p>
        </section>
      )}

      <section className="card overflow-hidden" aria-labelledby="list">
        <h2 id="list" className="border-b border-line px-5 py-4 text-[15px] font-semibold">{members.length} người có quyền truy cập</h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#fafaf8] text-left text-xs text-muted">
                <th className="px-5 py-2.5 font-medium">Người</th>
                <th className="px-3 font-medium">Quyền</th>
                <th className="px-3 font-medium">Đăng nhập gần nhất</th>
                <th className="px-5 font-medium"><span className="sr-only">Thao tác</span></th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const self = m.email === me.email;
                return (
                  <tr key={m.email} className="border-t border-[#eeeeea]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        {m.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.avatar_url} alt="" width={32} height={32} referrerPolicy="no-referrer" className="h-8 w-8 flex-none rounded-full" />
                        ) : (
                          <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[#eeeeea] text-xs font-semibold text-muted">{m.email[0]!.toUpperCase()}</span>
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{m.name ?? m.email}{self && <span className="font-normal text-muted"> (bạn)</span>}</div>
                          {m.name && <div className="truncate text-xs text-muted">{m.email}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {isAdmin && !self ? <RoleSelect email={m.email} role={m.role} /> : <Badge tone={m.role === "admin" ? "ok" : undefined}>{m.role === "admin" ? "Quản trị viên" : "Thành viên"}</Badge>}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {m.last_sign_in_at ? `${fmtDate(vnDate(m.last_sign_in_at))} ${vnTime(m.last_sign_in_at)}` : "Chưa đăng nhập"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {isAdmin && passwords && <ResetPassword email={m.email} />}
                      {isAdmin && !self && <RemoveMember email={m.email} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
