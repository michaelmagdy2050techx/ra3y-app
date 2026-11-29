"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { bookOnline } from "@/app/actions/online";
import { TestPicker } from "@/components/TestPicker";
import { SubmitButton } from "@/components/SubmitButton";

type T = Parameters<typeof TestPicker>[0]["tests"];
type Slot = { at: string; label: string; left: number };

const dayLabel = (ymd: string, i: number) => {
  if (i === 0) return "النهارده";
  if (i === 1) return "بكرة";
  return new Intl.DateTimeFormat("ar-EG", { weekday: "short", timeZone: "UTC" }).format(new Date(ymd + "T12:00:00Z"));
};

export function BookForm({ slug, tests, days, homeFee, homeVisits, signedIn, userName }: {
  slug: string; tests: T; days: string[]; homeFee: number; homeVisits: boolean; signedIn: boolean; userName?: string;
}) {
  const [state, action] = useActionState(bookOnline, undefined);
  const [day, setDay] = useState(days[0]);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState("");

  useEffect(() => {
    let live = true;
    setSlots(null);
    setSlot("");
    fetch(`/api/slots?lab=${slug}&date=${day}`).then((r) => r.json()).then((d) => live && setSlots(d)).catch(() => live && setSlots([]));
    return () => { live = false; };
  }, [day, slug]);

  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="slot" value={slot} />
      <section>
        <h2 className="font-semibold mb-3">1. اختار التحاليل</h2>
        <TestPicker tests={tests} homeFee={homeFee} homeVisits={homeVisits} visitField />
      </section>

      <section>
        <h2 className="font-semibold mb-3">2. اختار اليوم والميعاد</h2>
        <div className="flex gap-2 overflow-x-auto pb-2" role="radiogroup" aria-label="اليوم">
          {days.map((d, i) => (
            <button type="button" key={d} role="radio" aria-checked={d === day} onClick={() => setDay(d)}
              className={`shrink-0 w-16 rounded-xl border py-2 text-center ${d === day ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface"}`}>
              <span className="block text-xs">{dayLabel(d, i)}</span>
              <span className="block text-lg font-bold tabular-nums">{Number(d.slice(8))}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-8 gap-2" role="radiogroup" aria-label="الميعاد">
          {slots === null && <p className="col-span-full text-sm text-muted">جاري تحميل المواعيد…</p>}
          {slots?.length === 0 && <p className="col-span-full text-sm text-muted">لا توجد مواعيد متاحة في هذا اليوم.</p>}
          {slots?.map((s) => (
            <button type="button" key={s.at} role="radio" aria-checked={slot === s.at} disabled={s.left <= 0} onClick={() => setSlot(s.at)}
              className={`h-10 rounded-lg border text-sm tabular-nums disabled:opacity-40 disabled:line-through ${slot === s.at ? "border-brand bg-brand text-white" : "border-line bg-surface hover:border-brand"}`}>
              {s.label}
            </button>
          ))}
        </div>
      </section>

      <section className="panel p-5">
        <h2 className="font-semibold mb-3">3. بياناتك</h2>
        {signedIn ? (
          <p className="text-sm">هتحجز باسم <b>{userName}</b>.</p>
        ) : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label><span className="label">الاسم بالكامل</span><input name="name" required className="input" autoComplete="name" /></label>
              <label><span className="label">رقم الموبايل</span><input name="phone" required className="input" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="01012345678" /></label>
              <label><span className="label">النوع</span><select name="gender" className="input"><option value="">—</option><option value="M">ذكر</option><option value="F">أنثى</option></select></label>
              <label><span className="label">كلمة مرور لحسابك</span><input name="password" type="password" required minLength={6} className="input" dir="ltr" autoComplete="new-password" /></label>
            </div>
            <p className="hint">هنعملك حساب عشان تتابع الحجز وتستلم النتيجة. عندك حساب؟ <Link href={`/l/${slug}/login?next=/l/${slug}/book`} className="text-brand">سجّل دخول</Link></p>
          </>
        )}
        <label className="block mt-4"><span className="label">ملاحظات (اختياري)</span><textarea name="notes" className="input" placeholder="مثال: الطبيب المعالج، أدوية بتاخدها…" /></label>
      </section>

      {state?.error && <p role="alert" className="rounded-lg bg-cap-red/10 text-cap-red px-4 py-3 text-sm">{state.error}</p>}
      <div className="flex items-center justify-end gap-3">
        {!slot && <span className="text-sm text-muted">اختار ميعاد الأول</span>}
        <SubmitButton className="btn-primary h-12 px-8 text-base" pendingText="جاري الحجز…">تأكيد الحجز</SubmitButton>
      </div>
    </form>
  );
}
