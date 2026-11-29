"use client";
import { useActionState } from "react";
import { createWalkIn } from "@/app/actions/bookings";
import { TestPicker } from "@/components/TestPicker";
import { SubmitButton } from "@/components/SubmitButton";

type P = { name: string; phone: string; gender: string | null; birthDate: string } | null;
type T = Parameters<typeof TestPicker>[0]["tests"];

export function WalkInForm({ tests, homeFee, homeVisits, patient }: { tests: T; homeFee: number; homeVisits: boolean; patient: P }) {
  const [state, action] = useActionState(createWalkIn, undefined);
  const now = new Date();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(now);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  return (
    <form action={action} className="space-y-6">
      {state?.error && <p role="alert" className="rounded-lg bg-cap-red/10 text-cap-red px-4 py-3 text-sm">{state.error}</p>}
      <section className="panel p-5">
        <h2 className="panel-title mb-4">بيانات المريض</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label><span className="label">رقم الموبايل</span>
            <input name="phone" required defaultValue={patient?.phone} className="input" dir="ltr" inputMode="tel" placeholder="01012345678" /></label>
          <label><span className="label">الاسم بالكامل</span>
            <input name="name" required defaultValue={patient?.name} className="input" /></label>
          <label><span className="label">النوع</span>
            <select name="gender" defaultValue={patient?.gender ?? ""} className="input">
              <option value="">—</option><option value="M">ذكر</option><option value="F">أنثى</option>
            </select></label>
          <label><span className="label">تاريخ الميلاد</span>
            <input type="date" name="birthDate" defaultValue={patient?.birthDate} className="input" /></label>
        </div>
        <p className="hint">لو الرقم مسجل قبل كده، الحجز هيتضاف لملف المريض نفسه.</p>
      </section>

      <section>
        <h2 className="panel-title mb-3">التحاليل</h2>
        <TestPicker tests={tests} homeFee={homeFee} homeVisits={homeVisits} showDiscount visitField />
      </section>

      <section className="panel p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <label><span className="label">التاريخ</span><input type="date" name="date" defaultValue={today} className="input" /></label>
        <label><span className="label">الوقت</span><input type="time" name="time" defaultValue={time} className="input" /></label>
        <label><span className="label">المدفوع الآن (ج.م)</span><input type="number" min={0} name="payNow" className="input" inputMode="numeric" /></label>
        <label><span className="label">طريقة الدفع</span>
          <select name="method" className="input">
            <option value="CASH">نقدي</option><option value="CARD">بطاقة</option><option value="WALLET">محفظة إلكترونية</option><option value="INSTAPAY">إنستاباي</option>
          </select></label>
        <label className="sm:col-span-2 lg:col-span-4"><span className="label">ملاحظات</span><textarea name="notes" className="input" placeholder="مثال: المريض صائم، طبيب معالج…" /></label>
      </section>
      <div className="flex justify-end"><SubmitButton pendingText="جاري الحفظ…">حفظ الحجز</SubmitButton></div>
    </form>
  );
}
