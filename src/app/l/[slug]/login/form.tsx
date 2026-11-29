"use client";
import { useActionState } from "react";
import { patientLogin, patientRegister } from "@/app/actions/auth";
import { SubmitButton } from "@/components/SubmitButton";

export function PatientAuth({ mode, slug, next }: { mode: "login" | "register"; slug: string; next?: string }) {
  const [state, action] = useActionState(mode === "login" ? patientLogin : patientRegister, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="slug" value={slug} />
      {next && <input type="hidden" name="next" value={next} />}
      {state?.error && <p role="alert" className="text-sm text-cap-red">{state.error}</p>}
      {mode === "register" && (
        <label className="block"><span className="label">الاسم بالكامل</span><input name="name" required className="input" autoComplete="name" /></label>
      )}
      <label className="block"><span className="label">رقم الموبايل</span><input name="phone" required className="input" dir="ltr" inputMode="tel" autoComplete="username" placeholder="01012345678" /></label>
      {mode === "register" && (
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">النوع</span><select name="gender" className="input"><option value="">—</option><option value="M">ذكر</option><option value="F">أنثى</option></select></label>
          <label><span className="label">تاريخ الميلاد</span><input type="date" name="birthDate" className="input" /></label>
        </div>
      )}
      <label className="block"><span className="label">كلمة المرور</span>
        <input name="password" type="password" required minLength={mode === "register" ? 6 : undefined} className="input" dir="ltr" autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
      <SubmitButton className="btn-primary w-full" pendingText="لحظة…">{mode === "login" ? "دخول" : "إنشاء الحساب"}</SubmitButton>
    </form>
  );
}
