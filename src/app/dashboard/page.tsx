import Link from "next/link";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { cairoYmd, dayRange, egp, fmtDay, fmtTime, num } from "@/lib/format";
import { STATUS } from "@/lib/labels";
import { dailySeries } from "@/lib/stats";
import { PageHeader, Panel, Stat, Tube, Specimen, Empty, Notice } from "@/components/ui";
import { RevenueBars } from "@/components/Charts";

export const metadata = { title: "الرئيسية" };

export default async function Overview({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { user, labId } = await requireStaff();
  const sp = await searchParams;
  const r = user.role;
  const today = cairoYmd();
  const { start, end } = dayRange(today);
  const money = can.money.includes(r);

  const [todayBookings, pending, toRelease, revenueToday, dues, lowStock, myQueue, series] = await Promise.all([
    db.booking.findMany({
      where: { labId, scheduledAt: { gte: start, lt: end }, status: { not: "CANCELLED" } },
      include: { patient: true, items: { include: { test: true } } },
      orderBy: { scheduledAt: "asc" },
    }),
    db.booking.count({ where: { labId, status: "PENDING" } }),
    db.booking.count({ where: { labId, releasedAt: null, status: { in: ["IN_PROGRESS", "SAMPLE_COLLECTED"] }, items: { every: { status: "DONE" } } } }),
    db.payment.aggregate({ where: { labId, createdAt: { gte: start, lt: end } }, _sum: { amount: true } }),
    db.$queryRaw<{ s: bigint; c: bigint }[]>`SELECT coalesce(sum(total-paid),0)::bigint s, count(*)::bigint c FROM "Booking" WHERE "labId"=${labId} AND status <> 'CANCELLED' AND total > paid`,
    db.$queryRaw<{ c: bigint }[]>`SELECT count(*)::bigint c FROM "InventoryItem" WHERE "labId"=${labId} AND quantity <= "minQuantity"`,
    db.bookingTest.count({ where: { status: { not: "DONE" }, booking: { labId, status: { in: ["SAMPLE_COLLECTED", "IN_PROGRESS"] } }, ...(r === "TECHNICIAN" ? { OR: [{ technicianId: user.id }, { technicianId: null }] } : {}) } }),
    money ? dailySeries(labId, 30) : Promise.resolve([]),
  ]);
  const lowCount = Number(lowStock[0]?.c || 0);
  const due = { sum: Number(dues[0]?.s || 0), count: Number(dues[0]?.c || 0) };
  const monthRevenue = series.reduce((s, d) => s + d.revenue, 0);

  return (
    <>
      {sp.denied && <Notice tone="red">ليس لديك صلاحية لفتح هذه الصفحة.</Notice>}
      <PageHeader title={`أهلاً، ${user.name.split(" ").find((w) => !/^(د|م|أ)\.?$/.test(w)) ?? user.name}`} sub={fmtDay(new Date())}
        actions={can.bookings.includes(r) && <Link href="/dashboard/bookings/new" className="btn-primary">حجز جديد بالمعمل</Link>} />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
        <Stat label="حجوزات اليوم" value={num(todayBookings.length)} tone="blue"
          note={`${num(todayBookings.filter((b) => b.visitType === "HOME_VISIT").length)} زيارة منزلية`} />
        {can.bookings.includes(r) && <Stat label="بانتظار التأكيد" value={num(pending)} tone="gold" note={<Link className="text-brand" href="/dashboard/bookings?status=PENDING">راجع الطلبات</Link>} />}
        {can.work.includes(r) && <Stat label={r === "TECHNICIAN" ? "تحاليل في انتظارك" : "تحاليل قيد التنفيذ"} value={num(myQueue)} tone="lavender" note={<Link className="text-brand" href="/dashboard/work">افتح قائمة الشغل</Link>} />}
        {r === "LAB_ADMIN" && <Stat label="نتائج تنتظر الاعتماد" value={num(toRelease)} tone="green" note={<Link className="text-brand" href="/dashboard/bookings?status=review">اعتمد النتائج</Link>} />}
        {money && <Stat label="إيراد اليوم" value={egp(revenueToday._sum.amount || 0)} tone="green" />}
        {money && <Stat label="مستحقات على المرضى" value={egp(due.sum)} tone="red" note={`${num(due.count)} حجز غير مسدد بالكامل`} />}
        {can.inventory.includes(r) && <Stat label="أصناف ناقصة" value={num(lowCount)} tone={lowCount ? "red" : "grey"} note={<Link className="text-brand" href="/dashboard/inventory?filter=low">عرض النواقص</Link>} />}
      </div>

      <div className="grid xl:grid-cols-[1fr_380px] gap-6">
        {money ? (
          <Panel title="الإيراد — آخر 30 يوم" actions={<span className="text-sm text-muted">الإجمالي {egp(monthRevenue)}</span>}>
            <RevenueBars data={series} />
          </Panel>
        ) : (
          <Panel title="مواعيد اليوم" pad={false}>
            <TodayList bookings={todayBookings} />
          </Panel>
        )}
        <Panel title="حالة حجوزات اليوم">
          {todayBookings.length === 0 ? <p className="text-sm text-muted">لا توجد حجوزات اليوم.</p> : (
            <ul className="space-y-2.5">
              {(Object.keys(STATUS) as (keyof typeof STATUS)[]).filter((s) => s !== "CANCELLED").map((s) => {
                const c = todayBookings.filter((b) => b.status === s).length;
                const pct = todayBookings.length ? (c / todayBookings.length) * 100 : 0;
                return (
                  <li key={s}>
                    <div className="flex justify-between text-sm mb-1"><span>{STATUS[s].label}</span><span className="tabular-nums text-muted">{num(c)}</span></div>
                    <div className="h-1.5 rounded-full bg-sunken overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: `rgb(var(--cap-${STATUS[s].cap}))` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
      {money && (
        <Panel title="مواعيد اليوم" pad={false} className="mt-6">
          <TodayList bookings={todayBookings} />
        </Panel>
      )}
    </>
  );
}

type B = Awaited<ReturnType<typeof db.booking.findMany<{ include: { patient: true; items: { include: { test: true } } } }>>>;
function TodayList({ bookings }: { bookings: B }) {
  if (!bookings.length) return <Empty title="لا توجد مواعيد اليوم" text="الحجوزات الأونلاين والحجوزات من المعمل ستظهر هنا." />;
  return (
    <div className="overflow-x-auto">
      <table className="table">
        <thead><tr><th>الموعد</th><th>الحجز</th><th>المريض</th><th>التحاليل</th><th>الحالة</th></tr></thead>
        <tbody>
          {bookings.map((b) => (
            <tr key={b.id}>
              <td className="tabular-nums whitespace-nowrap">{fmtTime(b.scheduledAt)}</td>
              <td><Link href={`/dashboard/bookings/${b.id}`}><Specimen n={b.number} /></Link></td>
              <td>
                <Link href={`/dashboard/bookings/${b.id}`} className="font-medium hover:text-brand">{b.patient.name}</Link>
                {b.visitType === "HOME_VISIT" && <span className="chip ms-2">منزلي</span>}
              </td>
              <td className="text-muted max-w-[280px] truncate">{b.items.map((i) => i.test.code).join("، ")}</td>
              <td><Tube cap={STATUS[b.status].cap}>{STATUS[b.status].label}</Tube></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
