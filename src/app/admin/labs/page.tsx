import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { cairoYmd, egp, fmtDate, monthRange, num } from "@/lib/format";
import { LAB_STATUS, PLAN } from "@/lib/labels";
import { PageHeader, Tube, Empty } from "@/components/ui";

export const metadata = { title: "المعامل" };

export default async function Labs() {
  await requireSuperAdmin();
  const { start, end } = monthRange(cairoYmd().slice(0, 7));
  const labs = await db.lab.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { users: { where: { role: { not: "PATIENT" } } }, patients: true } } } });
  const bookings = await db.booking.groupBy({ by: ["labId"], where: { createdAt: { gte: start, lt: end } }, _count: true });
  const bm = new Map(bookings.map((b) => [b.labId, b._count]));
  return (
    <>
      <PageHeader title="المعامل" sub={`${num(labs.length)} معمل مشترك`} actions={<Link href="/admin/labs/new" className="btn-primary">إضافة معمل</Link>} />
      <div className="panel overflow-x-auto">
        {labs.length === 0 ? <Empty title="لا توجد معامل بعد" action={<Link href="/admin/labs/new" className="btn-primary">أضف أول معمل</Link>} /> : (
          <table className="table">
            <thead><tr><th>المعمل</th><th>الرابط</th><th>الباقة</th><th>الحالة</th><th>الاشتراك ينتهي</th><th>الرسوم</th><th>المستخدمين</th><th>المرضى</th><th>حجوزات الشهر</th></tr></thead>
            <tbody>{labs.map((l) => (
              <tr key={l.id}>
                <td><Link href={`/admin/labs/${l.id}`} className="font-medium hover:text-brand">{l.name}</Link><div className="text-xs text-muted">{l.city}</div></td>
                <td dir="ltr" className="text-end text-muted">/l/{l.slug}</td>
                <td>{PLAN[l.plan]}</td>
                <td><Tube cap={LAB_STATUS[l.status].cap}>{LAB_STATUS[l.status].label}</Tube></td>
                <td className="whitespace-nowrap">{l.subscriptionEnds ? fmtDate(l.subscriptionEnds) : "—"}</td>
                <td className="tabular-nums">{egp(l.monthlyFee)}</td>
                <td className="tabular-nums">{num(l._count.users)}</td>
                <td className="tabular-nums">{num(l._count.patients)}</td>
                <td className="tabular-nums">{num(bm.get(l.id) || 0)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
