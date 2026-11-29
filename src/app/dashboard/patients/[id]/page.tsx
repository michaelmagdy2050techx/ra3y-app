import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { ageFrom, egp, fmtDate, fmtDateTime, waLink } from "@/lib/format";
import { METHOD, STATUS } from "@/lib/labels";
import { appUrl } from "@/lib/storage";
import { PageHeader, Panel, Stat, Tube, Specimen, Empty } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { setPatientPassword, updatePatient } from "@/app/actions/patients";

export const metadata = { title: "ملف المريض" };

export default async function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  const { labId, lab } = await requireStaff(can.patients);
  const { id } = await params;
  const p = await db.patient.findFirst({
    where: { id, labId },
    include: { bookings: { include: { items: { include: { test: true } }, payments: true }, orderBy: { scheduledAt: "desc" } } },
  });
  if (!p) notFound();
  const active = p.bookings.filter((b) => b.status !== "CANCELLED");
  const charged = active.reduce((s, b) => s + b.total, 0);
  const paid = active.reduce((s, b) => s + b.paid, 0);
  const age = ageFrom(p.birthDate);

  // statement: charges and payments in date order with running balance
  const lines = [
    ...active.map((b) => ({ at: b.createdAt, text: `حجز #${b.number} — ${b.items.length} تحليل`, debit: b.total, credit: 0, href: `/dashboard/bookings/${b.id}` })),
    ...p.bookings.flatMap((b) => b.payments.map((x) => ({
      at: x.createdAt, text: `${x.amount < 0 ? "استرداد" : "دفعة"} ${METHOD[x.method]} — حجز #${b.number}`, debit: x.amount < 0 ? -x.amount : 0, credit: x.amount > 0 ? x.amount : 0, href: `/dashboard/bookings/${b.id}`,
    }))),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  let bal = 0;
  const statement = lines.map((l) => ({ ...l, bal: (bal += l.debit - l.credit) }));
  const portal = `${appUrl()}/l/${lab.slug}/login`;

  return (
    <>
      <PageHeader title={p.name} sub={<span dir="ltr">{p.phone}</span>}
        actions={<>
          <Link href={`/dashboard/bookings/new?patient=${p.id}`} className="btn-primary">حجز جديد</Link>
          <a href={waLink(p.phone, `مرحباً ${p.name}، يمكنك متابعة حجوزاتك ونتائجك في ${lab.name} من هنا: ${portal}`)} target="_blank" rel="noopener" className="btn-outline"><MessageCircle size={16} /> واتساب</a>
        </>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat label="عدد الزيارات" value={active.length} tone="blue" />
        <Stat label="إجمالي المعاملات" value={egp(charged)} tone="lavender" />
        <Stat label="المدفوع" value={egp(paid)} tone="green" />
        <Stat label="الرصيد المستحق" value={egp(charged - paid)} tone={charged - paid > 0 ? "red" : "grey"} />
      </div>

      <div className="grid xl:grid-cols-[1fr_360px] gap-6">
        <div className="space-y-6 min-w-0">
          <Panel title="الزيارات والنتائج" pad={false}>
            {p.bookings.length === 0 ? <Empty title="لا توجد زيارات بعد" /> : (
              <div className="overflow-x-auto"><table className="table">
                <thead><tr><th>الحجز</th><th>التاريخ</th><th>التحاليل</th><th>الحالة</th><th>المبلغ</th><th></th></tr></thead>
                <tbody>{p.bookings.map((b) => (
                  <tr key={b.id}>
                    <td><Link href={`/dashboard/bookings/${b.id}`}><Specimen n={b.number} /></Link></td>
                    <td className="whitespace-nowrap">{fmtDate(b.scheduledAt)}</td>
                    <td className="text-muted max-w-[240px] truncate">{b.items.map((i) => i.test.code).join("، ")}</td>
                    <td><Tube cap={STATUS[b.status].cap}>{STATUS[b.status].label}</Tube></td>
                    <td className="tabular-nums whitespace-nowrap">{egp(b.total)}</td>
                    <td>{b.releasedAt && <Link href={`/r/${b.shareToken}`} target="_blank" className="text-brand text-sm">النتيجة</Link>}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </Panel>
          <Panel title="كشف الحساب" pad={false}>
            {statement.length === 0 ? <Empty title="لا توجد معاملات" /> : (
              <div className="overflow-x-auto"><table className="table">
                <thead><tr><th>التاريخ</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr></thead>
                <tbody>{statement.map((l, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap text-muted">{fmtDateTime(l.at)}</td>
                    <td><Link href={l.href} className="hover:text-brand">{l.text}</Link></td>
                    <td className="tabular-nums">{l.debit ? egp(l.debit) : ""}</td>
                    <td className="tabular-nums text-cap-green">{l.credit ? egp(l.credit) : ""}</td>
                    <td className={`tabular-nums font-medium ${l.bal > 0 ? "text-cap-red" : ""}`}>{egp(l.bal)}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="البيانات">
            <form action={updatePatient} className="space-y-3">
              <input type="hidden" name="id" value={p.id} />
              <label className="block"><span className="label">الاسم</span><input name="name" defaultValue={p.name} className="input" /></label>
              <label className="block"><span className="label">الموبايل</span><input name="phone" defaultValue={p.phone} className="input" dir="ltr" /></label>
              <div className="grid grid-cols-2 gap-3">
                <label><span className="label">النوع</span><select name="gender" defaultValue={p.gender ?? ""} className="input"><option value="">—</option><option value="M">ذكر</option><option value="F">أنثى</option></select></label>
                <label><span className="label">تاريخ الميلاد</span><input type="date" name="birthDate" defaultValue={p.birthDate?.toISOString().slice(0, 10)} className="input" /></label>
              </div>
              {age !== null && <p className="hint">السن: {age} سنة</p>}
              <label className="block"><span className="label">ملاحظات طبية</span><textarea name="notes" defaultValue={p.notes ?? ""} className="input" placeholder="أمراض مزمنة، أدوية…" /></label>
              <SubmitButton className="btn-outline w-full">حفظ البيانات</SubmitButton>
            </form>
          </Panel>
          <Panel title="حساب المريض على التطبيق">
            <p className="text-sm text-muted mb-3">
              {p.userId ? "المريض لديه حساب ويستطيع متابعة نتائجه. يمكنك تعيين كلمة مرور جديدة له." : "أنشئ للمريض حساباً ليتابع حجوزاته ونتائجه من موبايله."}
            </p>
            <form action={setPatientPassword} className="flex gap-2">
              <input type="hidden" name="id" value={p.id} />
              <input name="password" minLength={6} required placeholder="كلمة مرور (6 أحرف+)" className="input" dir="ltr" />
              <SubmitButton className="btn-outline">{p.userId ? "تعيين" : "إنشاء"}</SubmitButton>
            </form>
            <p className="hint">ابعت للمريض الرقم وكلمة المرور على واتساب. يدخل من: <span dir="ltr">{portal}</span></p>
          </Panel>
        </div>
      </div>
    </>
  );
}
