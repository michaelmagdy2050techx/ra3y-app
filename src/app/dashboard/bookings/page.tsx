import Link from "next/link";
import type { Prisma, BookingStatus } from "@prisma/client";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayRange, egp, fmtDate, fmtTime, normPhone } from "@/lib/format";
import { STATUS } from "@/lib/labels";
import { PageHeader, Tube, Specimen, Empty } from "@/components/ui";

export const metadata = { title: "الحجوزات" };
const PER = 30;

export default async function Bookings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { labId } = await requireStaff([...can.bookings, "ACCOUNTANT"]);
  const sp = await searchParams;
  const status = sp.status || "all";
  const page = Math.max(1, Number(sp.page) || 1);
  const q = (sp.q || "").trim();

  const where: Prisma.BookingWhereInput = { labId };
  if (status === "review") Object.assign(where, { releasedAt: null, status: { in: ["IN_PROGRESS", "SAMPLE_COLLECTED"] }, items: { every: { status: "DONE" } } });
  else if (status === "unpaid") Object.assign(where, { status: { not: "CANCELLED" } });
  else if (status !== "all") where.status = status as BookingStatus;
  if (sp.date) { const r = dayRange(sp.date); where.scheduledAt = { gte: r.start, lt: r.end }; }
  if (q) {
    const n = Number(q.replace("#", ""));
    where.OR = [
      { patient: { name: { contains: q, mode: "insensitive" } } },
      { patient: { phone: { contains: normPhone(q) || q } } },
      ...(Number.isInteger(n) && n > 0 ? [{ number: n }] : []),
    ];
  }
  let rows = await db.booking.findMany({
    where, include: { patient: true, items: { include: { test: true } } },
    orderBy: status === "PENDING" ? { scheduledAt: "asc" } : { scheduledAt: "desc" },
    skip: status === "unpaid" ? 0 : (page - 1) * PER, take: status === "unpaid" ? 500 : PER + 1,
  });
  if (status === "unpaid") rows = rows.filter((b) => b.total > b.paid);
  const hasMore = status !== "unpaid" && rows.length > PER;
  rows = rows.slice(0, status === "unpaid" ? 500 : PER);

  const counts = await db.booking.groupBy({ by: ["status"], where: { labId }, _count: true });
  const c = (s: string) => counts.find((x) => x.status === s)?._count || 0;
  const tabs = [
    { key: "all", label: "الكل" },
    { key: "PENDING", label: `بانتظار التأكيد (${c("PENDING")})` },
    { key: "CONFIRMED", label: "مؤكدة" },
    { key: "SAMPLE_COLLECTED", label: "تم السحب" },
    { key: "IN_PROGRESS", label: "قيد التحليل" },
    { key: "review", label: "تنتظر الاعتماد" },
    { key: "READY", label: "جاهزة" },
    { key: "DELIVERED", label: "مسلّمة" },
    { key: "unpaid", label: "عليها مستحقات" },
    { key: "CANCELLED", label: "ملغاة" },
  ];
  const qs = (o: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const m = { status, q, date: sp.date, ...o };
    for (const [k, v] of Object.entries(m)) if (v && v !== "all") p.set(k, String(v));
    return `?${p}`;
  };

  return (
    <>
      <PageHeader title="الحجوزات" sub="كل الحجوزات الأونلاين وحجوزات المعمل"
        actions={<Link href="/dashboard/bookings/new" className="btn-primary">حجز جديد بالمعمل</Link>} />
      <nav className="flex gap-1.5 overflow-x-auto pb-2 mb-4">
        {tabs.map((t) => (
          <Link key={t.key} href={qs({ status: t.key, page: undefined })}
            className={`px-3 h-8 inline-flex items-center rounded-full text-sm whitespace-nowrap border ${status === t.key ? "bg-ink text-paper border-ink" : "border-line bg-surface text-muted hover:text-ink"}`}>
            {t.label}
          </Link>
        ))}
      </nav>
      <form className="flex flex-wrap gap-2 mb-4" role="search">
        <input type="hidden" name="status" value={status} />
        <input name="q" defaultValue={q} placeholder="اسم المريض، الموبايل، أو رقم الحجز" className="input max-w-xs" />
        <input type="date" name="date" defaultValue={sp.date} className="input w-auto" aria-label="تاريخ الموعد" />
        <button className="btn-outline">بحث</button>
        {(q || sp.date) && <Link href={qs({ q: undefined, date: undefined })} className="btn-ghost">مسح</Link>}
      </form>
      <div className="panel overflow-x-auto">
        {rows.length === 0 ? <Empty title="لا توجد حجوزات مطابقة" text="جرّب تغيير الفلتر أو البحث." /> : (
          <table className="table">
            <thead><tr><th>الحجز</th><th>المريض</th><th>الموعد</th><th>التحاليل</th><th>المبلغ</th><th>الحالة</th></tr></thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td><Link href={`/dashboard/bookings/${b.id}`}><Specimen n={b.number} /></Link></td>
                  <td>
                    <Link href={`/dashboard/bookings/${b.id}`} className="font-medium hover:text-brand">{b.patient.name}</Link>
                    <div className="text-xs text-muted" dir="ltr">{b.patient.phone}</div>
                  </td>
                  <td className="whitespace-nowrap">
                    <div>{fmtDate(b.scheduledAt)}</div>
                    <div className="text-xs text-muted">{fmtTime(b.scheduledAt)}{b.visitType === "HOME_VISIT" && " · منزلي"}{b.source === "ONLINE" && " · أونلاين"}</div>
                  </td>
                  <td className="text-muted max-w-[220px] truncate">{b.items.map((i) => i.test.code).join("، ")}</td>
                  <td className="whitespace-nowrap tabular-nums">
                    {egp(b.total)}
                    {b.total > b.paid && b.status !== "CANCELLED" && <div className="text-xs text-cap-red">متبقي {egp(b.total - b.paid)}</div>}
                  </td>
                  <td><Tube cap={STATUS[b.status].cap}>{STATUS[b.status].label}</Tube></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {(page > 1 || hasMore) && (
        <div className="flex justify-between mt-4">
          {page > 1 ? <Link className="btn-outline" href={qs({ page: page - 1 })}>السابق</Link> : <span />}
          {hasMore && <Link className="btn-outline" href={qs({ page: page + 1 })}>التالي</Link>}
        </div>
      )}
    </>
  );
}
