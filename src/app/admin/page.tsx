import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { cairoYmd, egp, fmtDate, monthRange, num } from "@/lib/format";
import { LAB_STATUS, PLAN } from "@/lib/labels";
import { PageHeader, Panel, Stat, Tube, Empty } from "@/components/ui";

export const metadata = { title: "إدارة المنصة" };

export default async function AdminHome() {
  await requireSuperAdmin();
  const { start, end } = monthRange(cairoYmd().slice(0, 7));
  const soon = new Date(Date.now() + 10 * 864e5);
  const [labs, subMonth, bookingsMonth, patients] = await Promise.all([
    db.lab.findMany({ orderBy: { createdAt: "desc" } }),
    db.subscriptionPayment.aggregate({ where: { createdAt: { gte: start, lt: end } }, _sum: { amount: true } }),
    db.booking.count({ where: { createdAt: { gte: start, lt: end } } }),
    db.patient.count(),
  ]);
  const active = labs.filter((l) => l.status === "ACTIVE");
  const mrr = active.reduce((s, l) => s + l.monthlyFee, 0);
  const expiring = labs.filter((l) => l.status !== "SUSPENDED" && l.subscriptionEnds && l.subscriptionEnds < soon);

  return (
    <>
      <PageHeader title="نظرة عامة على المنصة" actions={<Link href="/admin/labs/new" className="btn-primary">إضافة معمل</Link>} />
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-3 mb-6">
        <Stat label="المعامل" value={num(labs.length)} tone="blue" note={`${num(active.length)} مفعّل · ${num(labs.filter((l) => l.status === "TRIAL").length)} تجريبي`} />
        <Stat label="الدخل الشهري المتكرر" value={egp(mrr)} tone="green" />
        <Stat label="تحصيل الاشتراكات هذا الشهر" value={egp(subMonth._sum.amount || 0)} tone="lavender" />
        <Stat label="حجوزات كل المعامل هذا الشهر" value={num(bookingsMonth)} tone="gold" />
        <Stat label="إجمالي المرضى" value={num(patients)} tone="grey" />
      </div>
      <Panel title="اشتراكات تنتهي خلال 10 أيام" pad={false}>
        {expiring.length === 0 ? <Empty title="لا توجد اشتراكات قاربت على الانتهاء" /> : (
          <table className="table"><thead><tr><th>المعمل</th><th>الباقة</th><th>الحالة</th><th>ينتهي</th></tr></thead>
            <tbody>{expiring.map((l) => (
              <tr key={l.id}>
                <td><Link href={`/admin/labs/${l.id}`} className="font-medium hover:text-brand">{l.name}</Link></td>
                <td>{PLAN[l.plan]}</td><td><Tube cap={LAB_STATUS[l.status].cap}>{LAB_STATUS[l.status].label}</Tube></td>
                <td className={l.subscriptionEnds! < new Date() ? "text-cap-red" : ""}>{fmtDate(l.subscriptionEnds!)}</td>
              </tr>
            ))}</tbody></table>
        )}
      </Panel>
    </>
  );
}
