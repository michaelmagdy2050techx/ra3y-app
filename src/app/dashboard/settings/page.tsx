import Link from "next/link";
import { requireStaff, can } from "@/lib/auth";
import { appUrl } from "@/lib/storage";
import { fmtDate, egp } from "@/lib/format";
import { LAB_STATUS, PLAN } from "@/lib/labels";
import { PageHeader, Panel, Notice, Tube } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { FileInput } from "@/components/FileInput";
import { saveSettings } from "@/app/actions/lab";

export const metadata = { title: "إعدادات المعمل" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { lab } = await requireStaff(can.admin);
  const sp = await searchParams;
  const link = `${appUrl()}/l/${lab.slug}`;
  return (
    <>
      {sp.saved && <Notice>تم حفظ الإعدادات.</Notice>}
      <PageHeader title="إعدادات المعمل" />
      <div className="grid xl:grid-cols-[1fr_340px] gap-6">
        <form action={saveSettings} className="space-y-6">
          <Panel title="بيانات المعمل">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="sm:col-span-2"><span className="label">اسم المعمل</span><input name="name" required defaultValue={lab.name} className="input" /></label>
              <label><span className="label">التليفون</span><input name="phone" defaultValue={lab.phone ?? ""} className="input" dir="ltr" /></label>
              <label><span className="label">واتساب المعمل</span><input name="whatsapp" defaultValue={lab.whatsapp ?? ""} className="input" dir="ltr" /></label>
              <label><span className="label">العنوان</span><input name="address" defaultValue={lab.address ?? ""} className="input" /></label>
              <label><span className="label">المدينة</span><input name="city" defaultValue={lab.city ?? ""} className="input" /></label>
              <div><span className="label">لوجو المعمل</span><FileInput name="logo" accept="image/png,image/jpeg,image/webp" /></div>
              <label><span className="label">لون المعمل في التقارير</span><input type="color" name="accentColor" defaultValue={lab.accentColor} className="h-10 w-20 rounded border border-line" /></label>
            </div>
          </Panel>
          <Panel title="الحجز الأونلاين">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label><span className="label">بداية العمل (ساعة)</span><input type="number" min={0} max={23} name="workStart" defaultValue={lab.workStart} className="input" /></label>
              <label><span className="label">نهاية العمل (ساعة)</span><input type="number" min={1} max={24} name="workEnd" defaultValue={lab.workEnd} className="input" /></label>
              <label><span className="label">مدة الموعد (دقيقة)</span><input type="number" min={10} max={120} name="slotMinutes" defaultValue={lab.slotMinutes} className="input" /></label>
              <label><span className="label">حجوزات لكل موعد</span><input type="number" min={1} max={50} name="slotCapacity" defaultValue={lab.slotCapacity} className="input" /></label>
              <label><span className="label">رسوم الزيارة المنزلية</span><input type="number" min={0} name="homeVisitFee" defaultValue={lab.homeVisitFee} className="input" /></label>
            </div>
            <div className="mt-4 space-y-2">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="homeVisits" defaultChecked={lab.homeVisits} /> نقدم سحب عينات من المنزل</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="autoConfirm" defaultChecked={lab.autoConfirm} /> تأكيد الحجوزات الأونلاين تلقائياً (بدون مراجعة الاستقبال)</label>
            </div>
          </Panel>
          <Panel title="تقرير النتائج">
            <div className="space-y-4">
              <label className="block"><span className="label">اسم الطبيب المعتمد للتوقيع</span><input name="doctorName" defaultValue={lab.doctorName ?? ""} className="input" /></label>
              <label className="block"><span className="label">ملاحظة أسفل التقرير</span><textarea name="resultFooter" defaultValue={lab.resultFooter ?? ""} className="input" /></label>
            </div>
          </Panel>
          <div className="flex justify-end"><SubmitButton>حفظ الإعدادات</SubmitButton></div>
        </form>
        <div className="space-y-6">
          <Panel title="رابط الحجز للمرضى">
            <p className="text-sm text-muted mb-2">انشر الرابط على صفحة فيسبوك والواتساب. المرضى بيحجزوا منه ويتابعوا نتايجهم.</p>
            <p className="text-sm font-medium break-all" dir="ltr">{link}</p>
            <Link href={`/l/${lab.slug}`} target="_blank" className="btn-outline w-full mt-3">فتح صفحة المعمل</Link>
          </Panel>
          <Panel title="الاشتراك">
            <dl className="text-sm space-y-2">
              <div className="flex justify-between"><dt className="text-muted">الحالة</dt><dd><Tube cap={LAB_STATUS[lab.status].cap}>{LAB_STATUS[lab.status].label}</Tube></dd></div>
              <div className="flex justify-between"><dt className="text-muted">الباقة</dt><dd>{PLAN[lab.plan]}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">الرسوم الشهرية</dt><dd>{egp(lab.monthlyFee)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">ينتهي في</dt><dd>{lab.subscriptionEnds ? fmtDate(lab.subscriptionEnds) : "—"}</dd></div>
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}
