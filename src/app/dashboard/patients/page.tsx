import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { ageFrom, egp, fmtDate, normPhone, num } from "@/lib/format";
import { PageHeader, Empty } from "@/components/ui";

export const metadata = { title: "المرضى" };
const PER = 40;

export default async function Patients({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; owing?: string }> }) {
  const { labId } = await requireStaff(can.patients);
  const sp = await searchParams;
  const q = (sp.q || "").trim();
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.PatientWhereInput = { labId };
  if (q) where.OR = [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: normPhone(q) || q } }];

  const [patients, total] = await Promise.all([
    db.patient.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER }),
    db.patient.count({ where }),
  ]);
  const ids = patients.map((p) => p.id);
  const agg = ids.length
    ? await db.booking.groupBy({ by: ["patientId"], where: { patientId: { in: ids }, status: { not: "CANCELLED" } }, _sum: { total: true, paid: true }, _count: true, _max: { scheduledAt: true } })
    : [];
  const m = new Map(agg.map((a) => [a.patientId, a]));

  return (
    <>
      <PageHeader title="المرضى" sub={`${num(total)} مريض`} actions={<Link href="/dashboard/bookings/new" className="btn-primary">حجز لمريض جديد</Link>} />
      <form className="flex gap-2 mb-4" role="search">
        <input name="q" defaultValue={q} placeholder="ابحث بالاسم أو رقم الموبايل" className="input max-w-sm" />
        <button className="btn-outline">بحث</button>
      </form>
      <div className="panel overflow-x-auto">
        {patients.length === 0 ? <Empty title="لا يوجد مرضى مطابقون" /> : (
          <table className="table">
            <thead><tr><th>المريض</th><th>الموبايل</th><th>السن</th><th>عدد الزيارات</th><th>آخر زيارة</th><th>إجمالي المعاملات</th><th>المتبقي</th><th>حساب على التطبيق</th></tr></thead>
            <tbody>
              {patients.map((p) => {
                const a = m.get(p.id);
                const due = (a?._sum.total || 0) - (a?._sum.paid || 0);
                const age = ageFrom(p.birthDate);
                return (
                  <tr key={p.id}>
                    <td><Link href={`/dashboard/patients/${p.id}`} className="font-medium hover:text-brand">{p.name}</Link></td>
                    <td dir="ltr" className="text-end">{p.phone}</td>
                    <td>{age ?? "—"}</td>
                    <td className="tabular-nums">{num(a?._count || 0)}</td>
                    <td className="whitespace-nowrap">{a?._max.scheduledAt ? fmtDate(a._max.scheduledAt) : "—"}</td>
                    <td className="tabular-nums">{egp(a?._sum.total || 0)}</td>
                    <td className={`tabular-nums ${due > 0 ? "text-cap-red font-medium" : "text-muted"}`}>{due > 0 ? egp(due) : "—"}</td>
                    <td>{p.userId ? <span className="chip">مفعّل</span> : <span className="text-xs text-muted">لا</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {total > PER && (
        <div className="flex justify-between mt-4">
          {page > 1 ? <Link className="btn-outline" href={`?q=${encodeURIComponent(q)}&page=${page - 1}`}>السابق</Link> : <span />}
          {page * PER < total && <Link className="btn-outline" href={`?q=${encodeURIComponent(q)}&page=${page + 1}`}>التالي</Link>}
        </div>
      )}
    </>
  );
}
