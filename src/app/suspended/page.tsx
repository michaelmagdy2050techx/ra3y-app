import { logout } from "../actions/auth";
import { Logo } from "@/components/Logo";

export default function Suspended() {
  return (
    <main className="min-h-screen grid place-items-center px-4 text-center">
      <div className="max-w-md">
        <Logo />
        <h1 className="text-xl font-bold mt-8">اشتراك المعمل موقوف</h1>
        <p className="text-muted mt-2">تواصل مع إدارة منصة راعي لتجديد الاشتراك وإعادة تفعيل الحساب. بياناتك محفوظة كما هي.</p>
        <form action={logout} className="mt-6"><button className="btn-outline">تسجيل الخروج</button></form>
      </div>
    </main>
  );
}
