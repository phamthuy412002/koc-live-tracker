import { Suspense } from "react";
import { Sidebar } from "@/components/sidebar";
import { Account } from "@/components/account";
import { AUTH_ON, requireMember } from "@/lib/data";
import PageLoading from "./loading";

async function MemberGate({ children }: { children: React.ReactNode }) {
  const { user, isMember } = await requireMember();
  if (isMember) return children;
  return (
    <div className="card max-w-xl p-6">
      <h1 className="text-xl font-bold">Chưa có quyền truy cập</h1>
      <p className="mt-2 text-muted">
        Tài khoản {user.email} chưa nằm trong danh sách thành viên. Nhờ quản trị viên thêm email này ở trang Thành viên.
      </p>
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-wrap items-start">
      <Sidebar account={<Suspense><Account /></Suspense>} showMembers={AUTH_ON} />
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-6 px-8 pb-10 pt-7">
        <Suspense fallback={<PageLoading />}>
          <MemberGate>{children}</MemberGate>
        </Suspense>
      </main>
    </div>
  );
}
