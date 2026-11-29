import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { cairoYmd, dayRange, fmtTime, fmtDate, num } from "@/lib/format";
import { SAMPLE, refRange } from "@/lib/labels";
import { PageHeader, Specimen, Empty, Notice, Stat, CapDot, Tabs } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { assignTech, saveResults, setStatus } from "@/app/actions/bookings";

export const metadata = { title: "قائمة الشغل" };

export default async function Work({ searchParams }: { searchParams: Promise<{ saved?: string; view?: string }> }) {
  const { user, labId } = await requireStaff(can.work);
  const sp = await searchParams;
  const view = sp.view === "collect" ? "collect" : sp.view === "all" && user.role === "LAB_ADMIN" ? "all" : "mine";
  const tech = user.role === "TECHNICIAN";
  const mineFilter: Prisma.BookingTestWhereInput = tech || view === "mine" ? { OR: [{ technicianId: user.id }, { technicianId: null }] } : {};
  const { start, end } = dayRange(cairoYmd());

  const [queue, toCollect, doneToday] = await Promise.all([
    db.booking.findMany({
      where: { labId, status: { in: ["SAMPLE_COLLECTED", "IN_PROGRESS"] }, releasedAt: null, items: { some: { status: { not: "DONE" }, ...mineFilter } } },
      include: { patient: true, items: { where: mineFilter, include: { test: true, technician: true } } },
      orderBy: { scheduledAt: "asc" },
      take: 60,
    }),
    db.booking.findMany({
      where: { labId, status: "CONFIRMED", scheduledAt: { lt: end } },
      include: { patient: true, items: { include: { test: true } } },
      orderBy: { scheduledAt: "asc" },
      take: 60,
    }),
    db.bookingTest.count({ where: { technicianId: user.id, status: "DONE", completedAt: { gte: start, lt: end } } }),
  ]);
  const pendingItems = queue.reduce((s, b) => s + b.items.filter((i) => i.status !== "DONE").length, 0);

  return (
    <>
      {sp.saved && <Notice>تم حفظ النتائج.</Notice>}
      <PageHeader title={tech ? "شغلي" : "شغل المعمل"} sub="العينات المسحوبة والتحاليل المطلوب تسجيل نتائجها" />
      <div className="grid grid-cols-3 gap-3 mb-6">
        <Stat label="تحاليل منتظرة" value={num(pendingItems)} tone="lavender" />
        <Stat label="عينات لم تُسحب بعد" value={num(toCollect.length)} tone="blue" />
        <Stat label="أنجزتها اليوم" value={num(doneToday)} tone="green" />
      </div>
      <Tabs active={view} items={[
        { key: "mine", label: tech ? "تحاليلي" : "المسندة لي وغير المسندة", href: "/dashboard/work" },
        ...(user.role === "LAB_ADMIN" ? [{ key: "all", label: "كل التحاليل", href: "/dashboard/work?view=all" }] : []),
        { key: "collect", label: `سحب العينات (${toCollect.length})`, href: "/dashboard/work?view=collect" },
      ]} />

      {view === "collect" ? (
        toCollect.length === 0 ? <div className="panel"><Empty title="لا توجد عينات بانتظار السحب" /></div> : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {toCollect.map((b) => {
              const caps = [...new Set(b.items.map((i) => i.test.sampleType))];
              return (
                <article key={b.id} className="panel p-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div><div className="font-semibold">{b.patient.name}</div><div className="text-xs text-muted">{fmtDate(b.scheduledAt)} · {fmtTime(b.scheduledAt)}{b.visitType === "HOME_VISIT" && " · زيارة منزلية"}</div></div>
                    <Specimen n={b.number} />
                  </div>
                  <ul className="text-sm space-y-1">
                    {caps.map((c) => (
                      <li key={c} className="flex items-center gap-2"><CapDot cap={SAMPLE[c].cap} />{SAMPLE[c].label}
                        <span className="text-xs text-muted">({b.items.filter((i) => i.test.sampleType === c).map((i) => i.test.code).join("، ")})</span></li>
                    ))}
                  </ul>
                  {b.address && <p className="text-xs text-muted">{b.address}</p>}
                  <form action={setStatus} className="mt-auto"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="SAMPLE_COLLECTED" />
                    <SubmitButton className="btn-outline w-full">تم سحب العينة</SubmitButton></form>
                </article>
              );
            })}
          </div>
        )
      ) : queue.length === 0 ? (
        <div className="panel"><Empty title="لا توجد تحاليل منتظرة" text="عند سحب عينة جديدة وإسنادها لك ستظهر هنا ويصلك إشعار." /></div>
      ) : (
        <div className="space-y-4">
          {queue.map((b) => (
            <form key={b.id} action={saveResults} className="panel">
              <input type="hidden" name="bookingId" value={b.id} />
              <input type="hidden" name="back" value="work" />
              <div className="panel-head">
                <div className="flex items-center gap-3">
                  <Specimen n={b.number} />
                  <div>
                    <Link href={`/dashboard/bookings/${b.id}`} className="font-semibold hover:text-brand">{b.patient.name}</Link>
                    <div className="text-xs text-muted">{b.patient.gender === "M" ? "ذكر" : b.patient.gender === "F" ? "أنثى" : ""} · سُحبت {fmtTime(b.collectedAt ?? b.scheduledAt)}</div>
                  </div>
                </div>
                <SubmitButton className="btn-primary btn-sm">حفظ</SubmitButton>
              </div>
              <div className="divide-y divide-line/70">
                {b.items.map((it) => {
                  const numeric = it.test.refLow !== null || it.test.refHigh !== null || !!it.test.unit;
                  return (
                    <div key={it.id} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_160px_120px] gap-3 items-center px-5 py-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium"><CapDot cap={SAMPLE[it.test.sampleType].cap} />{it.test.name}</div>
                        <div className="text-xs text-muted mt-0.5" dir="ltr" style={{ textAlign: "right" }}>{refRange(it.test)} {it.test.unit}</div>
                      </div>
                      {numeric ? (
                        <input name={`value_${it.id}`} defaultValue={it.value ?? ""} inputMode="decimal" dir="ltr" className="input h-9" placeholder={it.test.unit ?? ""} aria-label={`نتيجة ${it.test.name}`} />
                      ) : (
                        <input name={`text_${it.id}`} defaultValue={it.valueText ?? ""} className="input h-9" placeholder={it.test.refText ?? "النتيجة"} aria-label={`نتيجة ${it.test.name}`} />
                      )}
                      <span className="hidden sm:block text-xs text-muted text-end">{it.status === "DONE" ? "✓ مسجل" : it.technician ? it.technician.name : "غير مسند"}</span>
                    </div>
                  );
                })}
              </div>
              {b.items.some((i) => !i.technicianId) && (
                <div className="px-5 py-2.5 border-t border-line bg-sunken/40 flex justify-end">
                  <button formAction={assignTech} className="btn-ghost btn-sm">استلام التحاليل غير المسندة</button>
                </div>
              )}
            </form>
          ))}
        </div>
      )}
    </>
  );
}
