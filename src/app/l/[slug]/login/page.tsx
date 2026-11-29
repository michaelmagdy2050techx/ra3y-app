import Link from "next/link";
import { db } from "@/lib/db";
import { PatientAuth } from "./form";

export const metadata = { title: "دخول المرضى" };

export default async function PatientLogin({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ next?: string }> }) {
  const { slug } = await params;
  const { next } = await searchParams;
  const lab = await db.lab.findUniqueOrThrow({ where: { slug } });
  const safeNext = next?.startsWith(`/l/${slug}/`) ? next : undefined;
  return (
    <main className="max-w-sm mx-auto px-4 py-12">
      <h1 className="text-2xl font-bold">دخول</h1>
      <p className="text-muted text-sm mt-1 mb-6">تابع حجوزاتك ونتائجك في {lab.name}</p>
      <PatientAuth mode="login" slug={slug} next={safeNext} />
      <p className="text-sm text-muted mt-6">أول مرة؟ <Link href={`/l/${slug}/register${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ""}`} className="text-brand">اعمل حساب</Link></p>
      <p className="text-xs text-muted mt-2">نسيت كلمة المرور؟ كلّم المعمل وهيعملك واحدة جديدة.</p>
    </main>
  );
}
