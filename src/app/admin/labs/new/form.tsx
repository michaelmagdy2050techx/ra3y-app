"use client";
import { useActionState } from "react";
import { createLab } from "@/app/actions/platform";
import { SubmitButton } from "@/components/SubmitButton";

export function NewLabForm() {
  const [state, action] = useActionState(createLab, undefined);
  return (
    <form action={action} className="max-w-3xl space-y-6">
      {state?.error && <p role="alert" className="rounded-lg bg-cap-red/10 text-cap-red px-4 py-3 text-sm">{state.error}</p>}
      <section className="panel p-5 grid sm:grid-cols-2 gap-4">
        <h2 className="panel-title sm:col-span-2">بيانات المعمل</h2>
        <label className="sm:col-span-2"><span className="label">اسم المعمل</span><input name="name" required className="input" placeholder="معمل النور للتحاليل الطبية" /></label>
        <label><span className="label">رابط المعمل</span>
          <div className="flex items-center gap-2" dir="ltr"><span className="text-sm text-muted">/l/</span><input name="slug" required pattern="[a-z0-9\-]{3,30}" className="input" placeholder="elnour" /></div>
          <span className="hint block">حروف إنجليزية صغيرة وأرقام فقط</span></label>
        <label><span className="label">المدينة</span><input name="city" className="input" /></label>
        <label><span className="label">تليفون المعمل</span><input name="phone" className="input" dir="ltr" /></label>
      </section>
      <section className="panel p-5 grid sm:grid-cols-3 gap-4">
        <h2 className="panel-title sm:col-span-3">الاشتراك</h2>
        <label><span className="label">الباقة</span><select name="plan" className="input"><option value="BASIC">أساسي (5 مستخدمين)</option><option value="PRO">احترافي (15 مستخدم)</option><option value="ENTERPRISE">مؤسسات (غير محدود)</option></select></label>
        <label><span className="label">الرسوم الشهرية (ج.م)</span><input type="number" min={0} name="monthlyFee" defaultValue={1000} className="input" /></label>
        <label><span className="label">أيام التجربة</span><input type="number" min={0} name="trialDays" defaultValue={14} className="input" /></label>
      </section>
      <section className="panel p-5 grid sm:grid-cols-3 gap-4">
        <h2 className="panel-title sm:col-span-3">حساب مدير المعمل</h2>
        <label><span className="label">الاسم</span><input name="adminName" required className="input" /></label>
        <label><span className="label">الموبايل</span><input name="adminPhone" required className="input" dir="ltr" /></label>
        <label><span className="label">كلمة المرور</span><input name="adminPassword" required minLength={6} className="input" dir="ltr" /></label>
      </section>
      <SubmitButton>إنشاء المعمل</SubmitButton>
    </form>
  );
}
