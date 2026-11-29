import Link from "next/link";
import { db } from "@/lib/db";
import { PatientAuth } from "../login/form";

export const metadata = { title: "حساب جديد" };

export default async function Register({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ next?: string }> }) {
  const { slug } = await params;
  const { next } = await searchParams;
  const lab = await db.lab.findUniqueOrThrow({ where: { slug } });
  const safeNext = next?.startsWith(`/l/${slug}/`) ? next : undefined;
  return (
    <main className="max-w-sm mx-auto px-4 py-12">
      <h1 className="text-2xl font-bold">حساب جديد</h1>
      <p className="text-muted text-sm mt-1 mb-6">في {lab.name}. لو ليك ملف في المعمل قبل كده، اطلب من الاستقبال يفعّل حسابك عشان تشوف نتايجك القديمة.</p>
      <PatientAuth mode="register" slug={slug} next={safeNext} />
      <p className="text-sm text-muted mt-6">عندك حساب؟ <Link href={`/l/${slug}/login`} className="text-brand">سجّل دخول</Link></p>
    </main>
  );
}
