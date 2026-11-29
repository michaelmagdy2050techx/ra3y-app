import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { cairoYmd, egp, fmtDate, monthRange, num } from "@/lib/format";
import { LAB_STATUS, PLAN, ROLE } from "@/lib/labels";
import { appUrl } from "@/lib/storage";
import { PageHeader, Panel, Stat, Tube, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { recordSubscription, resetLabAdmin, updateLab } from "@/app/actions/platform";

export const metadata = { title: "تفاصيل المعمل" };

export default async function LabDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireSuperAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const lab = await db.lab.findUnique({
    where: { id },
    include: { users: { where: { role: { not: "PATIENT" } }, orderBy: { role: "asc" } }, subPayments: { orderBy: { createdAt: "desc" } }, _count: { select: { patients: true, bookings: true } } },
  });
  if (!lab) notFound();
  const { start, end } = monthRange(cairoYmd().slice(0, 7));
  const month = await db.booking.count({ where: { labId: id, createdAt: { gte: start, lt: end } } });

  return (
    <>
      {sp.created && <Notice>تم إنشاء المعمل. ابعت للمدير رابط الدخول: <span dir="ltr">{appUrl()}/login</span></Notice>}
      <PageHeader title={lab.name} sub={<span dir="ltr">{appUrl()}/l/{lab.slug}</span>}
        actions={<Link href={`/l/${lab.slug}`} target="_blank" className="btn-outline">صفحة الحجز</Link>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat label="الحالة" value={<Tube cap={LAB_STATUS[lab.status].cap}>{LAB_STATUS[lab.status].label}</Tube>} />
        <Stat label="المرضى" value={num(lab._count.patients)} tone="blue" />
        <Stat label="كل الحجوزات" value={num(lab._count.bookings)} tone="lavender" note={`${num(month)} هذا الشهر`} />
        <Stat label="مدفوع للمنصة" value={egp(lab.subPayments.reduce((s, p) => s + p.amount, 0))} tone="green" />
      </div>
      <div className="grid xl:grid-cols-2 gap-6">
        <Panel title="الاشتراك">
          <form action={updateLab} className="grid sm:grid-cols-2 gap-4">
            <input type="hidden" name="id" value={lab.id} />
            <label><span className="label">الحالة</span><select name="status" defaultValue={lab.status} className="input">
              {Object.entries(LAB_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
            <label><span className="label">الباقة</span><select name="plan" defaultValue={lab.plan} className="input">
              {Object.entries(PLAN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label><span className="label">الرسوم الشهرية</span><input type="number" min={0} name="monthlyFee" defaultValue={lab.monthlyFee} className="input" /></label>
            <label><span className="label">ينتهي في</span><input type="date" name="subscriptionEnds" defaultValue={lab.subscriptionEnds?.toISOString().slice(0, 10)} className="input" /></label>
            <div className="sm:col-span-2"><SubmitButton className="btn-outline">حفظ</SubmitButton></div>
          </form>
          <form action={recordSubscription} className="mt-5 pt-5 border-t border-line grid sm:grid-cols-[100px_1fr_auto] gap-3 items-end">
            <input type="hidden" name="id" value={lab.id} />
            <label><span className="label">شهور</span><input type="number" min={1} name="months" defaultValue={1} className="input" /></label>
            <label><span className="label">المبلغ المدفوع</span><input type="number" min={0} name="amount" defaultValue={lab.monthlyFee} className="input" /></label>
            <SubmitButton>تسجيل دفع وتجديد</SubmitButton>
          </form>
          {lab.subPayments.length > 0 && (
            <ul className="mt-4 text-sm divide-y divide-line/70">
              {lab.subPayments.map((p) => <li key={p.id} className="flex justify-between py-2"><span className="text-muted">{fmtDate(p.createdAt)} · {p.months} شهر</span><span className="tabular-nums">{egp(p.amount)}</span></li>)}
            </ul>
          )}
        </Panel>
        <Panel title="فريق المعمل">
          <ul className="text-sm divide-y divide-line/70 mb-4">
            {lab.users.map((u) => <li key={u.id} className="flex justify-between py-2"><span>{u.name} <span className="text-muted">· {ROLE[u.role]}</span></span><span dir="ltr" className="text-muted">{u.phone}</span></li>)}
          </ul>
          <form action={resetLabAdmin} className="flex gap-2 pt-4 border-t border-line">
            <input type="hidden" name="id" value={lab.id} />
            <input name="password" minLength={6} required placeholder="كلمة مرور جديدة للمدير" className="input" dir="ltr" />
            <SubmitButton className="btn-outline">إعادة تعيين</SubmitButton>
          </form>
        </Panel>
      </div>
    </>
  );
}
