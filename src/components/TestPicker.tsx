"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";

type T = { id: string; code: string; name: string; category: string; price: number; instructions: string | null; cap: string };

/** Searchable, grouped checklist of lab tests with a running total. Posts `testIds`. */
export function TestPicker({ tests, homeFee = 0, showDiscount = false, visitField = false, homeVisits = true }: {
  tests: T[]; homeFee?: number; showDiscount?: boolean; visitField?: boolean; homeVisits?: boolean;
}) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [discount, setDiscount] = useState(0);
  const [home, setHome] = useState(false);
  const groups = useMemo(() => {
    const f = q.trim().toLowerCase();
    const list = tests.filter((t) => !f || t.name.toLowerCase().includes(f) || t.code.toLowerCase().includes(f) || t.category.includes(f));
    const m = new Map<string, T[]>();
    for (const t of list) m.set(t.category, [...(m.get(t.category) || []), t]);
    return [...m.entries()];
  }, [q, tests]);
  const chosen = tests.filter((t) => sel.has(t.id));
  const subtotal = chosen.reduce((s, t) => s + t.price, 0);
  const total = subtotal - Math.min(discount, subtotal) + (home ? homeFee : 0);
  const fmt = (n: number) => new Intl.NumberFormat("ar-EG").format(n) + " ج.م";
  const instr = [...new Set(chosen.map((t) => t.instructions).filter(Boolean))];
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="grid lg:grid-cols-[1fr_300px] gap-5">
      <div className="panel">
        <div className="p-3 border-b border-line relative">
          <Search size={16} className="absolute top-1/2 -translate-y-1/2 start-6 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم التحليل أو الكود…" className="input ps-10" aria-label="بحث في التحاليل" />
        </div>
        <div className="max-h-[440px] overflow-y-auto">
          {groups.length === 0 && <p className="p-6 text-sm text-muted text-center">لا توجد تحاليل مطابقة.</p>}
          {groups.map(([cat, list]) => (
            <div key={cat} role="group" aria-label={cat}>
              <div className="sticky top-0 z-10 bg-sunken px-4 py-1.5 text-xs font-semibold text-muted">{cat}</div>
              {list.map((t) => (
                <label key={t.id} className={`flex items-center gap-3 px-4 py-2.5 border-b border-line/60 cursor-pointer hover:bg-sunken/50 ${sel.has(t.id) ? "bg-brand-soft/60" : ""}`}>
                  <input type="checkbox" name="testIds" value={t.id} checked={sel.has(t.id)} onChange={() => toggle(t.id)} className="h-4 w-4 accent-[rgb(var(--brand))]" />
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: `rgb(var(--cap-${t.cap}))` }} />
                  <span className="flex-1 min-w-0 text-sm">{t.name}<span className="block text-muted text-[11px]">{t.code}{t.instructions && ` · ${t.instructions}`}</span></span>
                  <span className="text-sm tabular-nums font-medium">{fmt(t.price)}</span>
                </label>
              ))}
            </div>
          ))}
        </div>
      </div>
      <aside className="panel p-4 h-fit lg:sticky lg:top-20 space-y-3">
        <div className="text-sm font-semibold">التحاليل المختارة ({chosen.length})</div>
        {chosen.length === 0 ? <p className="text-sm text-muted">اختر تحليلاً أو أكثر من القائمة.</p> : (
          <ul className="text-sm space-y-1">
            {chosen.map((t) => <li key={t.id} className="flex justify-between gap-2"><span className="truncate">{t.name}</span><span className="tabular-nums">{fmt(t.price)}</span></li>)}
          </ul>
        )}
        {visitField && (
          <fieldset className="space-y-1.5 pt-2 border-t border-line">
            <legend className="label">مكان سحب العينة</legend>
            <label className="flex items-center gap-2 text-sm"><input type="radio" name="visitType" value="LAB_VISIT" checked={!home} onChange={() => setHome(false)} /> في المعمل</label>
            {homeVisits && <label className="flex items-center gap-2 text-sm"><input type="radio" name="visitType" value="HOME_VISIT" checked={home} onChange={() => setHome(true)} /> زيارة منزلية (+{fmt(homeFee)})</label>}
            {home && <textarea name="address" required placeholder="العنوان بالتفصيل" className="input mt-2" />}
          </fieldset>
        )}
        {showDiscount && (
          <label className="block pt-2 border-t border-line">
            <span className="label">خصم (ج.م)</span>
            <input type="number" name="discount" min={0} value={discount || ""} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))} className="input" inputMode="numeric" />
          </label>
        )}
        {instr.length > 0 && (
          <div className="text-xs rounded-lg bg-cap-gold/10 border border-cap-gold/30 p-2.5">
            <div className="font-semibold mb-1">تعليمات قبل التحليل</div>
            <ul className="list-disc ps-4 space-y-0.5">{instr.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
        )}
        <div className="flex justify-between items-baseline pt-3 border-t border-line">
          <span className="text-sm text-muted">الإجمالي</span>
          <span className="text-xl font-bold tabular-nums">{fmt(total)}</span>
        </div>
      </aside>
    </div>
  );
}
