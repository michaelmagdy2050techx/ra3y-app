import Link from "next/link";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { cairoYmd, dayRange, egp, fmtDate, fmtTime, monthRange, num } from "@/lib/format";
import { EXPENSE_CATEGORIES, METHOD } from "@/lib/labels";
import { PageHeader, Panel, Stat, Tabs, Empty, Specimen } from "@/components/ui";
import { RevenueBars } from "@/components/Charts";
import { SubmitButton } from "@/components/SubmitButton";
import { ConfirmButton } from "@/components/ConfirmButton";
import { addExpense, deleteExpense } from "@/app/actions/money";
import type { PaymentMethod } from "@prisma/client";

export const metadata = { title: "الحسابات" };

export default async function Accounting({ searchParams }: { searchParams: Promise<{ tab?: string; date?: string; month?: string }> }) {
  const { labId } = await requireStaff(can.money);
  const sp = await searchParams;
  const tab = ["daily", "monthly", "expenses", "dues"].includes(sp.tab || "") ? sp.tab! : "daily";
  const tabs = [
    { key: "daily", label: "اليومية", href: "?tab=daily" },
    { key: "monthly", label: "الشهرية", href: "?tab=monthly" },
    { key: "expenses", label: "المصروفات", href: "?tab=expenses" },
    { key: "dues", label: "مستحقات المرضى", href: "?tab=dues" },
  ];
  return (
    <>
      <PageHeader title="الحسابات" sub="الإيرادات والمصروفات وصافي الربح" />
      <Tabs items={tabs} active={tab} />
      {tab === "daily" && <Daily labId={labId} ymd={sp.date || cairoYmd()} />}
      {tab === "monthly" && <Monthly labId={labId} ym={sp.month || cairoYmd().slice(0, 7)} />}
      {tab === "expenses" && <Expenses labId={labId} ym={sp.month || cairoYmd().slice(0, 7)} />}
      {tab === "dues" && <Dues labId={labId} />}
    </>
  );
}

function byMethod(rows: { method: PaymentMethod; amount: number }[]) {
  const m = new Map<PaymentMethod, number>();
  for (const r of rows) m.set(r.method, (m.get(r.method) || 0) + r.amount);
  return m;
}

async function Daily({ labId, ymd }: { labId: string; ymd: string }) {
  const { start, end } = dayRange(ymd);
  const [payments, expenses, bookings] = await Promise.all([
    db.payment.findMany({ where: { labId, createdAt: { gte: start, lt: end } }, include: { booking: { include: { patient: true } }, receivedBy: true }, orderBy: { createdAt: "desc" } }),
    db.expense.findMany({ where: { labId, date: { gte: start, lt: end } } }),
    db.booking.aggregate({ where: { labId, createdAt: { gte: start, lt: end }, status: { not: "CANCELLED" } }, _sum: { total: true, discount: true }, _count: true }),
  ]);
  const income = payments.reduce((s, p) => s + p.amount, 0);
  const exp = expenses.reduce((s, e) => s + e.amount, 0);
  const methods = byMethod(payments);
  return (
    <>
      <form className="flex gap-2 mb-5 items-end">
        <input type="hidden" name="tab" value="daily" />
        <label><span className="label">اليوم</span><input type="date" name="date" defaultValue={ymd} className="input" /></label>
        <button className="btn-outline">عرض</button>
      </form>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat label="المقبوضات" value={egp(income)} tone="green" note={`${num(payments.length)} عملية`} />
        <Stat label="المصروفات" value={egp(exp)} tone="gold" />
        <Stat label="الصافي" value={egp(income - exp)} tone={income - exp >= 0 ? "blue" : "red"} />
        <Stat label="قيمة حجوزات اليوم" value={egp(bookings._sum.total || 0)} tone="lavender" note={`${num(bookings._count)} حجز · خصومات ${egp(bookings._sum.discount || 0)}`} />
      </div>
      <div className="grid xl:grid-cols-[1fr_320px] gap-6">
        <Panel title="حركة الخزنة" pad={false}>
          {payments.length === 0 ? <Empty title="لا توجد مدفوعات في هذا اليوم" /> : (
            <div className="overflow-x-auto"><table className="table">
              <thead><tr><th>الوقت</th><th>الحجز</th><th>المريض</th><th>الطريقة</th><th>استلمها</th><th>المبلغ</th></tr></thead>
              <tbody>{payments.map((p) => (
                <tr key={p.id}>
                  <td className="text-muted whitespace-nowrap">{fmtTime(p.createdAt)}</td>
                  <td><Link href={`/dashboard/bookings/${p.bookingId}`}><Specimen n={p.booking.number} /></Link></td>
                  <td>{p.booking.patient.name}</td>
                  <td>{METHOD[p.method]}</td>
                  <td className="text-muted">{p.receivedBy?.name ?? "—"}</td>
                  <td className={`tabular-nums font-medium ${p.amount < 0 ? "text-cap-red" : ""}`}>{egp(p.amount)}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Panel>
        <Panel title="حسب طريقة الدفع">
          <ul className="space-y-2 text-sm">
            {(Object.keys(METHOD) as PaymentMethod[]).map((m) => (
              <li key={m} className="flex justify-between"><span>{METHOD[m]}</span><span className="tabular-nums font-medium">{egp(methods.get(m) || 0)}</span></li>
            ))}
            <li className="flex justify-between pt-2 border-t border-line font-semibold"><span>الإجمالي</span><span className="tabular-nums">{egp(income)}</span></li>
          </ul>
          <p className="hint mt-3">النقدي المفروض يكون في الخزنة آخر اليوم: <b>{egp(methods.get("CASH") || 0)}</b></p>
        </Panel>
      </div>
    </>
  );
}

async function Monthly({ labId, ym }: { labId: string; ym: string }) {
  const { start, end } = monthRange(ym);
  const [payments, expenses, items, bookings, daily] = await Promise.all([
    db.payment.findMany({ where: { labId, createdAt: { gte: start, lt: end } }, select: { amount: true, method: true } }),
    db.expense.groupBy({ by: ["category"], where: { labId, date: { gte: start, lt: end } }, _sum: { amount: true } }),
    db.$queryRaw<{ name: string; c: bigint; s: bigint }[]>`
      SELECT t.name, count(*)::bigint c, sum(bt.price)::bigint s FROM "BookingTest" bt JOIN "Booking" b ON b.id=bt."bookingId" JOIN "Test" t ON t.id=bt."testId"
      WHERE b."labId"=${labId} AND b.status <> 'CANCELLED' AND b."scheduledAt" >= ${start} AND b."scheduledAt" < ${end}
      GROUP BY t.name ORDER BY s DESC LIMIT 8`,
    db.booking.aggregate({ where: { labId, scheduledAt: { gte: start, lt: end }, status: { not: "CANCELLED" } }, _sum: { total: true, discount: true }, _count: true }),
    db.$queryRaw<{ d: string; s: bigint }[]>`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Cairo','YYYY-MM-DD') d, sum(amount)::bigint s
      FROM "Payment" WHERE "labId"=${labId} AND "createdAt" >= ${start} AND "createdAt" < ${end} GROUP BY 1`,
  ]);
  const expDaily = await db.$queryRaw<{ d: string; s: bigint }[]>`
      SELECT to_char(("date" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Cairo','YYYY-MM-DD') d, sum(amount)::bigint s
      FROM "Expense" WHERE "labId"=${labId} AND "date" >= ${start} AND "date" < ${end} GROUP BY 1`;
  const income = payments.reduce((s, p) => s + p.amount, 0);
  const exp = expenses.reduce((s, e) => s + (e._sum.amount || 0), 0);
  const methods = byMethod(payments);
  const dm = new Map(daily.map((d) => [d.d, Number(d.s)]));
  const em = new Map(expDaily.map((d) => [d.d, Number(d.s)]));
  const [y, m] = ym.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const series = Array.from({ length: days }, (_, i) => {
    const d = `${ym}-${String(i + 1).padStart(2, "0")}`;
    return { label: String(i + 1), revenue: dm.get(d) || 0, expenses: em.get(d) || 0 };
  });
  const maxItem = Math.max(1, ...items.map((i) => Number(i.s)));

  return (
    <>
      <form className="flex gap-2 mb-5 items-end">
        <input type="hidden" name="tab" value="monthly" />
        <label><span className="label">الشهر</span><input type="month" name="month" defaultValue={ym} className="input" /></label>
        <button className="btn-outline">عرض</button>
      </form>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat label="إيرادات الشهر (مقبوضات)" value={egp(income)} tone="green" />
        <Stat label="مصروفات الشهر" value={egp(exp)} tone="gold" />
        <Stat label="صافي الربح" value={egp(income - exp)} tone={income - exp >= 0 ? "blue" : "red"} note={income ? `هامش ${Math.round(((income - exp) / income) * 100)}%` : undefined} />
        <Stat label="حجوزات الشهر" value={num(bookings._count)} tone="lavender" note={`قيمتها ${egp(bookings._sum.total || 0)}`} />
      </div>
      <Panel title="الإيراد والمصروفات يومياً" className="mb-6"><RevenueBars data={series} /></Panel>
      <div className="grid lg:grid-cols-3 gap-6">
        <Panel title="أكثر التحاليل دخلاً">
          {items.length === 0 ? <p className="text-sm text-muted">لا توجد بيانات.</p> : (
            <ul className="space-y-3">{items.map((i) => (
              <li key={i.name}>
                <div className="flex justify-between text-sm gap-3"><span className="truncate">{i.name}</span><span className="tabular-nums shrink-0">{egp(Number(i.s))}</span></div>
                <div className="h-1.5 bg-sunken rounded-full mt-1"><div className="h-full rounded-full bg-brand" style={{ width: `${(Number(i.s) / maxItem) * 100}%` }} /></div>
                <div className="text-xs text-muted mt-0.5">{num(Number(i.c))} مرة</div>
              </li>
            ))}</ul>
          )}
        </Panel>
        <Panel title="المصروفات حسب البند">
          {expenses.length === 0 ? <p className="text-sm text-muted">لا توجد مصروفات.</p> : (
            <ul className="space-y-2 text-sm">
              {expenses.sort((a, b) => (b._sum.amount || 0) - (a._sum.amount || 0)).map((e) => (
                <li key={e.category} className="flex justify-between"><span>{e.category}</span><span className="tabular-nums">{egp(e._sum.amount || 0)}</span></li>
              ))}
              <li className="flex justify-between font-semibold pt-2 border-t border-line"><span>الإجمالي</span><span className="tabular-nums">{egp(exp)}</span></li>
            </ul>
          )}
        </Panel>
        <Panel title="المقبوضات حسب طريقة الدفع">
          <ul className="space-y-2 text-sm">
            {(Object.keys(METHOD) as PaymentMethod[]).map((k) => (
              <li key={k} className="flex justify-between"><span>{METHOD[k]}</span><span className="tabular-nums">{egp(methods.get(k) || 0)}</span></li>
            ))}
            <li className="flex justify-between pt-2 border-t border-line text-muted"><span>إجمالي الخصومات الممنوحة</span><span className="tabular-nums">{egp(bookings._sum.discount || 0)}</span></li>
          </ul>
        </Panel>
      </div>
    </>
  );
}

async function Expenses({ labId, ym }: { labId: string; ym: string }) {
  const { start, end } = monthRange(ym);
  const rows = await db.expense.findMany({ where: { labId, date: { gte: start, lt: end } }, orderBy: { date: "desc" } });
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return (
    <div className="grid xl:grid-cols-[1fr_340px] gap-6">
      <Panel title={`مصروفات ${ym}`} actions={<span className="text-sm text-muted">الإجمالي {egp(total)}</span>} pad={false}>
        <form className="flex gap-2 p-4 border-b border-line items-end">
          <input type="hidden" name="tab" value="expenses" />
          <input type="month" name="month" defaultValue={ym} className="input w-auto" aria-label="الشهر" />
          <button className="btn-outline">عرض</button>
        </form>
        {rows.length === 0 ? <Empty title="لا توجد مصروفات مسجلة لهذا الشهر" /> : (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>التاريخ</th><th>البند</th><th>ملاحظة</th><th>المبلغ</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{fmtDate(r.date)}</td><td>{r.category}</td><td className="text-muted">{r.note}</td>
                <td className="tabular-nums font-medium">{egp(r.amount)}</td>
                <td><form action={deleteExpense}><input type="hidden" name="id" value={r.id} /><ConfirmButton message="حذف هذا المصروف؟">حذف</ConfirmButton></form></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Panel>
      <Panel title="تسجيل مصروف">
        <form action={addExpense} className="space-y-3">
          <label className="block"><span className="label">البند</span>
            <select name="category" className="input">{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="block"><span className="label">المبلغ (ج.م)</span><input type="number" name="amount" min={1} required className="input" inputMode="numeric" /></label>
          <label className="block"><span className="label">التاريخ</span><input type="date" name="date" defaultValue={cairoYmd()} className="input" /></label>
          <label className="block"><span className="label">ملاحظة</span><input name="note" className="input" /></label>
          <SubmitButton className="btn-primary w-full">حفظ المصروف</SubmitButton>
        </form>
      </Panel>
    </div>
  );
}

async function Dues({ labId }: { labId: string }) {
  const rows = await db.$queryRaw<{ id: string; name: string; phone: string; due: bigint; c: bigint }[]>`
    SELECT p.id, p.name, p.phone, sum(b.total-b.paid)::bigint due, count(*)::bigint c FROM "Booking" b JOIN "Patient" p ON p.id=b."patientId"
    WHERE b."labId"=${labId} AND b.status <> 'CANCELLED' AND b.total > b.paid GROUP BY p.id ORDER BY due DESC LIMIT 200`;
  const total = rows.reduce((s, r) => s + Number(r.due), 0);
  return (
    <Panel title="مرضى عليهم مستحقات" actions={<span className="text-sm font-semibold text-cap-red">{egp(total)}</span>} pad={false}>
      {rows.length === 0 ? <Empty title="لا توجد مستحقات" text="كل الحجوزات مسددة بالكامل." /> : (
        <div className="overflow-x-auto"><table className="table">
          <thead><tr><th>المريض</th><th>الموبايل</th><th>عدد الحجوزات</th><th>المستحق</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td><Link href={`/dashboard/patients/${r.id}`} className="font-medium hover:text-brand">{r.name}</Link></td>
              <td dir="ltr" className="text-end">{r.phone}</td>
              <td className="tabular-nums">{num(Number(r.c))}</td>
              <td className="tabular-nums font-semibold text-cap-red">{egp(Number(r.due))}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </Panel>
  );
}
