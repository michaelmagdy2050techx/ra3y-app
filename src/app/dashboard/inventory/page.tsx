import Link from "next/link";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { egp, fmtDate, fmtDateTime, num } from "@/lib/format";
import { INVENTORY_CATEGORIES } from "@/lib/labels";
import { PageHeader, Panel, Stat, Empty, Tube } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteItem, moveStock, saveItem } from "@/app/actions/inventory";

export const metadata = { title: "المخزون والنواقص" };

export default async function Inventory({ searchParams }: { searchParams: Promise<{ filter?: string; edit?: string; q?: string }> }) {
  const { user, labId } = await requireStaff(can.inventory);
  const sp = await searchParams;
  const manage = can.inventoryManage.includes(user.role);
  const all = await db.inventoryItem.findMany({ where: { labId }, orderBy: [{ category: "asc" }, { name: "asc" }] });
  const soon = new Date(Date.now() + 30 * 864e5);
  const low = all.filter((i) => i.quantity <= i.minQuantity);
  const expiring = all.filter((i) => i.expiresAt && i.expiresAt < soon);
  const q = (sp.q || "").trim();
  let items = sp.filter === "low" ? low : sp.filter === "expiring" ? expiring : all;
  if (q) items = items.filter((i) => i.name.includes(q) || i.category.includes(q));
  const value = all.reduce((s, i) => s + i.quantity * i.unitCost, 0);
  const editing = sp.edit ? all.find((i) => i.id === sp.edit) : null;
  const moves = await db.stockMovement.findMany({ where: { item: { labId } }, include: { item: true, user: true }, orderBy: { createdAt: "desc" }, take: 15 });

  const filters = [
    { key: undefined, label: `الكل (${all.length})` },
    { key: "low", label: `النواقص (${low.length})` },
    { key: "expiring", label: `ينتهي خلال 30 يوم (${expiring.length})` },
  ];

  return (
    <>
      <PageHeader title="المخزون والنواقص" sub="الكواشف والأنابيب والمستهلكات — ويصلك إشعار عند وصول أي صنف للحد الأدنى" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat label="عدد الأصناف" value={num(all.length)} tone="blue" />
        <Stat label="أصناف ناقصة" value={num(low.length)} tone={low.length ? "red" : "grey"} note={`${num(all.filter((i) => i.quantity <= 0).length)} نفد تماماً`} />
        <Stat label="قارب على الانتهاء" value={num(expiring.length)} tone="gold" />
        {manage && <Stat label="قيمة المخزون" value={egp(value)} tone="green" />}
      </div>

      <div className="grid 2xl:grid-cols-[1fr_340px] gap-6">
        <div className="space-y-6 min-w-0">
          <div className="flex flex-wrap gap-2 items-center">
            {filters.map((f) => (
              <Link key={f.label} href={f.key ? `?filter=${f.key}` : "?"} className={`px-3 h-8 inline-flex items-center rounded-full text-sm border ${sp.filter === f.key ? "bg-ink text-paper border-ink" : "border-line bg-surface text-muted"}`}>{f.label}</Link>
            ))}
            <form className="ms-auto"><input name="q" defaultValue={q} placeholder="بحث في الأصناف" className="input h-8 w-48" />{sp.filter && <input type="hidden" name="filter" value={sp.filter} />}</form>
          </div>
          <div className="panel overflow-x-auto">
            {items.length === 0 ? <Empty title={sp.filter === "low" ? "لا توجد نواقص" : "لا توجد أصناف"} text={sp.filter === "low" ? "كل الأصناف فوق الحد الأدنى." : "أضف أول صنف من النموذج."} /> : (
              <table className="table">
                <thead><tr><th className="min-w-[190px]">الصنف</th><th className="min-w-[150px]">الكمية</th><th>الصلاحية</th><th>حركة</th>{manage && <th></th>}</tr></thead>
                <tbody>
                  {items.map((i) => {
                    const pct = Math.min(100, (i.quantity / Math.max(1, i.minQuantity * 2)) * 100);
                    const state = i.quantity <= 0 ? "red" : i.quantity <= i.minQuantity ? "gold" : "green";
                    return (
                      <tr key={i.id}>
                        <td><div className="font-medium leading-snug">{i.name}</div><div className="text-xs text-muted truncate max-w-[220px]">{i.category}{i.supplier && ` · ${i.supplier}`}</div></td>
                        <td>
                          <div className="flex items-baseline justify-between text-sm"><b className="tabular-nums">{num(i.quantity)}</b><span className="text-xs text-muted">{i.unit} · حد أدنى {num(i.minQuantity)}</span></div>
                          <div className="h-1.5 bg-sunken rounded-full mt-1"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: `rgb(var(--cap-${state}))` }} /></div>
                        </td>
                        <td className="whitespace-nowrap text-sm">{i.expiresAt ? <span className={i.expiresAt < soon ? "text-cap-red" : ""}>{fmtDate(i.expiresAt)}</span> : <span className="text-muted">—</span>}</td>
                        <td>
                          <form action={moveStock} className="flex gap-1.5 flex-nowrap">
                            <input type="hidden" name="id" value={i.id} />
                            <input type="number" name="qty" min={0} required className="input h-8 w-16 px-2" aria-label="الكمية" />
                            {manage ? (
                              <select name="reason" className="input h-8 w-[88px] px-2" aria-label="نوع الحركة">
                                <option value="OUT">صرف</option><option value="IN">إضافة</option><option value="ADJUST">جرد</option>
                              </select>
                            ) : <input type="hidden" name="reason" value="OUT" />}
                            <button className="btn-outline btn-sm">{manage ? "تسجيل" : "صرف"}</button>
                          </form>
                        </td>
                        {manage && <td className="whitespace-nowrap"><Link href={`?edit=${i.id}`} className="text-sm text-brand">تعديل</Link></td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          <Panel title="آخر الحركات" pad={false}>
            {moves.length === 0 ? <Empty title="لا توجد حركات بعد" /> : (
              <ul className="divide-y divide-line/70 text-sm">{moves.map((m) => (
                <li key={m.id} className="px-5 py-2.5 flex flex-wrap gap-x-4 gap-y-1 items-center">
                  <Tube cap={m.reason === "IN" ? "green" : m.reason === "OUT" ? "red" : "grey"}>{m.reason === "IN" ? "إضافة" : m.reason === "OUT" ? "صرف" : "جرد"}</Tube>
                  <span className="font-medium">{m.item.name}</span>
                  <span className="tabular-nums" dir="ltr">{m.change > 0 ? `+${m.change}` : m.change}</span>
                  <span className="text-muted text-xs ms-auto">{m.user?.name} · {fmtDateTime(m.createdAt)}</span>
                </li>
              ))}</ul>
            )}
          </Panel>
        </div>

        {manage && (
          <Panel title={editing ? `تعديل: ${editing.name}` : "إضافة صنف"} className="h-fit">
            <form action={saveItem} className="space-y-3" key={editing?.id ?? "new"}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <label className="block"><span className="label">اسم الصنف</span><input name="name" required defaultValue={editing?.name} className="input" /></label>
              <div className="grid grid-cols-2 gap-3">
                <label><span className="label">التصنيف</span><select name="category" defaultValue={editing?.category} className="input">{INVENTORY_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
                <label><span className="label">الوحدة</span><input name="unit" defaultValue={editing?.unit ?? "قطعة"} className="input" /></label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {!editing && <label><span className="label">الكمية الحالية</span><input type="number" min={0} name="quantity" defaultValue={0} className="input" /></label>}
                <label><span className="label">الحد الأدنى</span><input type="number" min={0} name="minQuantity" defaultValue={editing?.minQuantity ?? 0} className="input" /></label>
                <label><span className="label">تكلفة الوحدة</span><input type="number" min={0} name="unitCost" defaultValue={editing?.unitCost ?? 0} className="input" /></label>
                <label><span className="label">تاريخ الصلاحية</span><input type="date" name="expiresAt" defaultValue={editing?.expiresAt?.toISOString().slice(0, 10)} className="input" /></label>
              </div>
              <label className="block"><span className="label">المورد</span><input name="supplier" defaultValue={editing?.supplier ?? ""} className="input" /></label>
              <SubmitButton className="btn-primary w-full">{editing ? "حفظ التعديل" : "إضافة الصنف"}</SubmitButton>
              {editing && <Link href="?" className="btn-ghost w-full">إلغاء</Link>}
            </form>
            {editing && (
              <form action={deleteItem} className="mt-3 pt-3 border-t border-line"><input type="hidden" name="id" value={editing.id} />
                <ConfirmButton message="حذف هذا الصنف وكل حركاته؟" className="btn-danger w-full">حذف الصنف</ConfirmButton></form>
            )}
          </Panel>
        )}
      </div>
    </>
  );
}
