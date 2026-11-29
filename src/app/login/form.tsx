"use client";
import { useActionState } from "react";
import { staffLogin } from "../actions/auth";
import { SubmitButton } from "@/components/SubmitButton";

export function StaffLoginForm() {
  const [state, action] = useActionState(staffLogin, undefined);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <p role="alert" className="text-sm text-cap-red">{state.error}</p>}
      <label className="block">
        <span className="label">رقم الموبايل</span>
        <input name="phone" inputMode="tel" autoComplete="username" required className="input" dir="ltr" placeholder="01012345678" />
      </label>
      <label className="block">
        <span className="label">كلمة المرور</span>
        <input name="password" type="password" autoComplete="current-password" required className="input" dir="ltr" />
      </label>
      {state?.choices && (
        <fieldset className="panel p-3 space-y-2">
          <legend className="text-sm font-medium px-1">هذا الرقم مسجل في أكثر من معمل، اختر المعمل:</legend>
          {state.choices.map((c, i) => (
            <label key={c.id} className="flex items-center gap-2 text-sm">
              <input type="radio" name="userId" value={c.id} defaultChecked={i === 0} /> {c.lab}
            </label>
          ))}
        </fieldset>
      )}
      <SubmitButton className="btn-primary w-full" pendingText="جاري الدخول…">دخول</SubmitButton>
    </form>
  );
}
