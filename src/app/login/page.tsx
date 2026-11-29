import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { Logo } from "@/components/Logo";
import { StaffLoginForm } from "./form";

export const metadata = { title: "دخول فريق العمل" };

export default async function LoginPage() {
  const u = await getUser();
  if (u?.role === "SUPER_ADMIN") redirect("/admin");
  if (u && u.role !== "PATIENT") redirect("/dashboard");
  return (
    <main className="min-h-screen grid lg:grid-cols-2">
      <div className="flex flex-col justify-center px-4 sm:px-12 py-10">
        <div className="w-full max-w-sm mx-auto">
          <Link href="/"><Logo /></Link>
          <h1 className="text-2xl font-bold mt-10">دخول فريق المعمل</h1>
          <p className="text-sm text-muted mt-1 mb-6">للمدير والاستقبال والفنيين والمحاسبين.</p>
          <StaffLoginForm />
          <p className="text-xs text-muted mt-8">
            مريض؟ ادخل من صفحة المعمل الخاصة بك لحجز التحاليل ومتابعة النتائج.
          </p>
        </div>
      </div>
      <aside className="hidden lg:flex bg-brand text-white p-12 flex-col justify-end relative overflow-hidden">
        <div className="absolute inset-0 opacity-[.08]" style={{ backgroundImage: "repeating-linear-gradient(90deg,#fff 0 2px,transparent 2px 22px)" }} />
        <div className="relative max-w-md">
          <p className="text-3xl font-bold leading-snug">من الحجز حتى تسليم النتيجة، كل خطوة في مكانها.</p>
          <p className="mt-4 text-white/80">الاستقبال يؤكد، الفني يسجّل، المدير يعتمد، والمريض يستلم نتيجته على موبايله.</p>
        </div>
      </aside>
    </main>
  );
}
