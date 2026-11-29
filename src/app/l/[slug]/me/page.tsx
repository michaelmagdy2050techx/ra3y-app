import Link from "next/link";
import { requirePatient } from "@/lib/auth";
import { db } from "@/lib/db";
import { egp, fmtDateTime } from "@/lib/format";
import { STATUS } from "@/lib/labels";
import { Tube, Empty } from "@/components/ui";
import { logout } from "@/app/actions/auth";

export const metadata = { title: "حسابي" };

export default async function Me({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, patient } = await requirePatient(slug);
  const bookings = await db.booking.findMany({ where: { patientId: patient.id }, include: { items: { include: { test: true } } }, orderBy: { scheduledAt: "desc" } });
  const ready = bookings.filter((b) => b.releasedAt && b.status === "READY");
  const upcoming = bookings.filter((b) => ["PENDING", "CONFIRMED"].includes(b.status));
  const due = bookings.filter((b) => b.status !== "CANCELLED").reduce((s, b) => s + b.total - b.paid, 0);

  return (
    <main className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-start justify-between gap-3 mb-6">
        <div><h1 className="text-2xl font-bold">أهلاً، {user.name.split(" ")[0]}</h1><p className="text-sm text-muted" dir="ltr" style={{ textAlign: "right" }}>{user.phone}</p></div>
        <div className="flex gap-2">
          <Link href={`/l/${slug}/book`} className="btn-primary">حجز جديد</Link>
          <form action={logout}><button className="btn-ghost">خروج</button></form>
        </div>
      </div>

      {ready.length > 0 && (
        <section className="mb-6 rounded-xl border p-4" style={{ borderColor: "rgb(var(--cap-green) / .4)", background: "rgb(var(--cap-green) / .06)" }}>
          <h2 className="font-semibold mb-2">نتائج جاهزة</h2>
          <ul className="space-y-2">{ready.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-3">
              <span className="text-sm">حجز رقم {b.number} — {b.items.map((i) => i.test.code).join("، ")}</span>
              <Link href={`/l/${slug}/me/bookings/${b.id}`} className="btn-primary btn-sm">عرض النتيجة</Link>
            </li>
          ))}</ul>
        </section>
      )}
      {due > 0 && <p className="mb-6 text-sm rounded-lg bg-cap-gold/10 border border-cap-gold/30 px-4 py-3">عليك مبلغ متبقي {egp(due)} يُدفع في المعمل.</p>}

      <h2 className="font-semibold mb-3">حجوزاتي</h2>
      {bookings.length === 0 ? (
        <div className="panel"><Empty title="لا توجد حجوزات بعد" text="احجز أول تحليل وتابع حالته هنا خطوة بخطوة." action={<Link href={`/l/${slug}/book`} className="btn-primary">احجز الآن</Link>} /></div>
      ) : (
        <ul className="space-y-3">
          {[...upcoming, ...bookings.filter((b) => !upcoming.includes(b))].map((b) => (
            <li key={b.id}>
              <Link href={`/l/${slug}/me/bookings/${b.id}`} className="panel p-4 flex items-center gap-4 hover:border-brand">
                <div className="flex-1 min-w-0">
                  <div className="font-medium">{fmtDateTime(b.scheduledAt)}</div>
                  <div className="text-sm text-muted truncate">{b.items.map((i) => i.test.name).join("، ")}</div>
                </div>
                <Tube cap={STATUS[b.status].cap}>{STATUS[b.status].label}</Tube>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
