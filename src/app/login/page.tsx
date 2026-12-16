import { redirect } from "next/navigation";
import { GoogleButton } from "./google-button";
import { PasswordForm } from "./password-form";
import { Logo } from "@/components/logo";
import { AUTH_MODE, AUTH_ON } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

const ERRORS: Record<string, string> = {
  not_invited: "Tài khoản Google này chưa được mời vào hệ thống. Nhờ quản trị viên thêm email của bạn ở trang Thành viên, rồi đăng nhập lại.",
  cancelled: "Bạn đã huỷ đăng nhập với Google.",
  failed: "Đăng nhập không thành công. Thử lại sau ít phút.",
};

const POINTS = [
  ["Giờ live và giờ gắn giỏ", "Tự đổ về từ TikTok Shop mỗi sáng, so với cam kết từng hợp đồng."],
  ["Cảnh báo sớm", "KOC thiếu giờ, hợp đồng sắp hết hạn, mẫu chưa trả, tài khoản chưa gán."],
  ["Chi phí trên mỗi giờ giỏ", "Biết ngay KOC nào đáng tiền, KOC nào cần nhắc."],
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (!AUTH_ON) redirect("/");
  const sp = await searchParams;
  const { data } = await (await createClient()).auth.getUser();
  if (data.user && !sp.error) redirect("/");
  const error = typeof sp.error === "string" ? ERRORS[sp.error] ?? ERRORS.failed : null;
  const next = typeof sp.next === "string" ? sp.next : undefined;

  return (
    <main className="flex min-h-screen flex-wrap">
      <section className="flex flex-[1_1_420px] flex-col justify-between gap-10 bg-ink px-10 py-10 text-white max-md:hidden">
        <div className="flex items-center gap-2.5">
          <Logo />
          <span className="text-base font-bold">KOC Live Tracker</span>
        </div>
        <div className="max-w-md">
          <h2 className="text-3xl font-bold leading-tight text-balance">Theo dõi KOC live đủ giờ, đủ giỏ, đúng hợp đồng.</h2>
          <ul className="mt-8 flex flex-col gap-5">
            {POINTS.map(([t, d]) => (
              <li key={t} className="flex gap-3">
                <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-cart" />
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="mt-0.5 block text-sm text-[#c9c9c4]">{d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-[#9a9a94]">Dữ liệu nội bộ. Chỉ thành viên được mời mới truy cập được.</p>
      </section>

      <section className="flex flex-[1_1_480px] items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 md:hidden">
            <Logo />
            <span className="text-base font-bold">KOC Live Tracker</span>
          </div>
          <h1 className="text-2xl font-bold">Đăng nhập</h1>
          <p className="mt-2 text-muted">{AUTH_MODE === "password" ? "Dùng email và mật khẩu quản trị viên đã cấp cho bạn." : "Dùng tài khoản Google công ty đã được quản trị viên mời."}</p>
          {error && (
            <p role="alert" className="mt-5 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3 text-[13px] leading-relaxed text-[#7f1d1d]">
              {error}
            </p>
          )}
          {AUTH_MODE === "password" ? (
            <div className="mt-7">
              <PasswordForm next={next} />
              <p className="mt-6 text-xs leading-relaxed text-muted">Quên mật khẩu: nhờ quản trị viên đặt lại ở trang Thành viên.</p>
            </div>
          ) : (
            <>
              <div className="mt-7">
                <GoogleButton next={next} />
              </div>
              <p className="mt-6 text-xs leading-relaxed text-muted">
                Lần đầu đăng nhập, Google sẽ hỏi bạn cho phép chia sẻ tên, email và ảnh đại diện. Hệ thống không đọc thư, Drive hay dữ liệu Google khác.
              </p>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
