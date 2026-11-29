import Link from "next/link";
export default function NotFound() {
  return (
    <main className="min-h-screen grid place-items-center px-4 text-center">
      <div><h1 className="text-xl font-bold">الصفحة غير موجودة</h1><p className="text-muted mt-2">ممكن الرابط اتغير أو اتكتب غلط.</p><Link href="/" className="btn-outline mt-6">الرئيسية</Link></div>
    </main>
  );
}
