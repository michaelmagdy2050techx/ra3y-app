import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, Printer, FileText, Upload } from "lucide-react";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { ageFrom, egp, fmtDateTime, waLink } from "@/lib/format";
import { FLAG, METHOD, SAMPLE, STATUS, STATUS_FLOW, refRange } from "@/lib/labels";
import { appUrl } from "@/lib/storage";
import { Panel, Tube, Specimen, Notice, CapDot } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ConfirmButton } from "@/components/ConfirmButton";
import { FileInput } from "@/components/FileInput";
import { addPayment, assignTech, releaseResults, saveResults, setStatus, uploadReport, updateDiscount } from "@/app/actions/bookings";

export const metadata = { title: "تفاصيل الحجز" };

export default async function BookingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { user, labId, lab } = await requireStaff();
  const { id } = await params;
  const sp = await searchParams;
  const b = await db.booking.findFirst({
    where: { id, labId },
    include: {
      patient: true,
      items: { include: { test: true, technician: true }, orderBy: { test: { category: "asc" } } },
      payments: { include: { receivedBy: true }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!b) notFound();
  const r = user.role;
  const techs = await db.user.findMany({ where: { labId, role: { in: ["TECHNICIAN", "LAB_ADMIN"] }, active: true }, orderBy: { name: "asc" } });
  const allDone = b.items.every((i) => i.status === "DONE");
  const due = b.total - b.paid;
  const resultUrl = `${appUrl()}/r/${b.shareToken}`;
  const canEdit = can.work.includes(r) && !["PENDING", "CANCELLED"].includes(b.status) && (!b.releasedAt || r === "LAB_ADMIN");
  const age = ageFrom(b.patient.birthDate);
  const msgConfirm = `مرحباً ${b.patient.name}، تم تأكيد حجزك في ${lab.name} يوم ${fmtDateTime(b.scheduledAt)}. رقم الحجز ${b.number}.${lab.address ? ` العنوان: ${lab.address}.` : ""}`;
  const msgResult = `مرحباً ${b.patient.name}، نتيجة تحاليلك في ${lab.name} جاهزة (حجز رقم ${b.number}).\nلعرض وتحميل النتيجة: ${resultUrl}`;
  const stepIdx = STATUS_FLOW.indexOf(b.status);

  return (
    <>
      {sp.created && <Notice>تم حفظ الحجز بنجاح.</Notice>}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="flex items-start gap-4">
          <Specimen n={b.number} />
          <div>
            <h1 className="text-[22px] font-bold leading-tight">{b.patient.name}</h1>
            <p className="text-sm text-muted mt-1">
              {fmtDateTime(b.scheduledAt)} · {b.visitType === "HOME_VISIT" ? "زيارة منزلية" : "في المعمل"} · {b.source === "ONLINE" ? "حجز أونلاين" : "حجز من المعمل"}
            </p>
          </div>
        </div>
        <Tube cap={STATUS[b.status].cap}>{STATUS[b.status].label}</Tube>
      </div>

      {b.status !== "CANCELLED" && (
        <ol className="flex items-center gap-0 mb-6 overflow-x-auto" aria-label="مراحل الحجز">
          {STATUS_FLOW.map((s, i) => (
            <li key={s} className="flex items-center flex-1 min-w-[96px]">
              <div className="flex flex-col items-center gap-1 text-center">
                <span className={`h-3 w-3 rounded-full ${i <= stepIdx ? "" : "bg-line"}`} style={i <= stepIdx ? { background: `rgb(var(--cap-${STATUS[s].cap}))` } : undefined} />
                <span className={`text-[11px] ${i === stepIdx ? "font-semibold text-ink" : "text-muted"}`}>{STATUS[s].label}</span>
              </div>
              {i < STATUS_FLOW.length - 1 && <span className={`flex-1 h-px mx-1 -mt-4 ${i < stepIdx ? "bg-brand" : "bg-line"}`} />}
            </li>
          ))}
        </ol>
      )}

      {/* action bar */}
      <div className="flex flex-wrap gap-2 mb-6 no-print">
        {can.bookings.includes(r) && b.status === "PENDING" && (
          <form action={setStatus}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="CONFIRMED" /><SubmitButton>تأكيد الحجز</SubmitButton></form>
        )}
        {[...can.bookings, "TECHNICIAN"].includes(r) && ["CONFIRMED", "PENDING"].includes(b.status) && (
          <form action={setStatus}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="SAMPLE_COLLECTED" /><SubmitButton className="btn-outline">تم سحب العينة</SubmitButton></form>
        )}
        {r === "LAB_ADMIN" && !b.releasedAt && !["PENDING", "CANCELLED"].includes(b.status) && (
          <form action={releaseResults}><input type="hidden" name="bookingId" value={b.id} />
            <SubmitButton className={allDone || b.resultFile ? "btn-primary" : "btn-outline"}>اعتماد وإرسال النتيجة للمريض</SubmitButton></form>
        )}
        {can.bookings.includes(r) && b.status === "READY" && (
          <form action={setStatus}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="DELIVERED" /><SubmitButton className="btn-outline">تم التسليم</SubmitButton></form>
        )}
        {b.releasedAt && (
          <>
            <a href={waLink(b.patient.phone, msgResult)} target="_blank" rel="noopener" className="btn-primary"><MessageCircle size={16} /> إرسال النتيجة واتساب</a>
            <Link href={`/r/${b.shareToken}`} target="_blank" className="btn-outline"><Printer size={16} /> طباعة النتيجة</Link>
          </>
        )}
        {b.status === "CONFIRMED" && (
          <a href={waLink(b.patient.phone, msgConfirm)} target="_blank" rel="noopener" className="btn-outline"><MessageCircle size={16} /> إرسال التأكيد واتساب</a>
        )}
        <Link href={`/dashboard/bookings/${b.id}/invoice`} target="_blank" className="btn-outline"><FileText size={16} /> الفاتورة</Link>
        {can.bookings.includes(r) && ["PENDING", "CONFIRMED", "SAMPLE_COLLECTED"].includes(b.status) && (
          <form action={setStatus} className="ms-auto"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="CANCELLED" />
            <ConfirmButton message="إلغاء هذا الحجز؟" className="btn-danger">إلغاء الحجز</ConfirmButton></form>
        )}
      </div>

      <div className="grid xl:grid-cols-[1fr_340px] gap-6">
        <div className="space-y-6 min-w-0">
          <Panel title="التحاليل والنتائج" pad={false}
            actions={b.releasedAt ? <span className="chip">معتمدة {fmtDateTime(b.releasedAt)}</span> : allDone ? <span className="chip">كل النتائج مسجلة</span> : null}>
            <form action={saveResults}>
              <input type="hidden" name="bookingId" value={b.id} />
              <div className="overflow-x-auto">
                <table className="table">
                  <thead><tr><th>التحليل</th><th>العينة</th><th className="min-w-[150px]">النتيجة</th><th>المرجعي</th><th>الحالة</th><th>الفني</th></tr></thead>
                  <tbody>
                    {b.items.map((it) => {
                      const numeric = it.test.refLow !== null || it.test.refHigh !== null || !!it.test.unit;
                      const mine = r !== "TECHNICIAN" || !it.technicianId || it.technicianId === user.id;
                      return (
                        <tr key={it.id}>
                          <td><div className="font-medium">{it.test.name}</div><div className="text-xs text-muted" dir="ltr">{it.test.code}</div></td>
                          <td><span className="inline-flex items-center gap-1.5 text-xs text-muted whitespace-nowrap"><CapDot cap={SAMPLE[it.test.sampleType].cap} />{SAMPLE[it.test.sampleType].label}</span></td>
                          <td>
                            {canEdit && mine ? (
                              numeric ? (
                                <div className="flex items-center gap-1.5">
                                  <input name={`value_${it.id}`} defaultValue={it.value ?? ""} inputMode="decimal" className="input h-9 w-24" dir="ltr" aria-label={`نتيجة ${it.test.name}`} />
                                  <span className="text-xs text-muted" dir="ltr">{it.test.unit}</span>
                                </div>
                              ) : (
                                <input name={`text_${it.id}`} defaultValue={it.valueText ?? ""} className="input h-9" placeholder={it.test.refText ?? ""} aria-label={`نتيجة ${it.test.name}`} />
                              )
                            ) : (
                              <span className="font-semibold tabular-nums" dir="ltr">{it.value ?? it.valueText ?? "—"} {it.value !== null && it.test.unit}</span>
                            )}
                          </td>
                          <td className="text-xs text-muted whitespace-nowrap" dir="ltr">{refRange(it.test)}</td>
                          <td>{it.flag ? <Tube cap={FLAG[it.flag].cap}>{FLAG[it.flag].label}</Tube> : <span className="text-xs text-muted">{it.status === "DONE" ? "مسجل" : it.status === "IN_PROGRESS" ? "جاري" : "منتظر"}</span>}</td>
                          <td className="text-sm whitespace-nowrap">{it.technician?.name ?? <span className="text-muted">—</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {canEdit && <div className="p-4 border-t border-line flex justify-end"><SubmitButton>حفظ النتائج</SubmitButton></div>}
            </form>
          </Panel>

          {(can.bookings.includes(r) || r === "LAB_ADMIN") && b.status !== "CANCELLED" && !b.releasedAt && (
            <Panel title="إسناد للفني">
              <form action={assignTech} className="flex flex-wrap gap-2 items-end">
                <input type="hidden" name="bookingId" value={b.id} />
                <label className="flex-1 min-w-[200px]"><span className="label">الفني المسؤول عن التحاليل غير المكتملة</span>
                  <select name="technicianId" className="input" defaultValue={b.items.find((i) => i.technicianId)?.technicianId ?? ""}>
                    <option value="">— بدون —</option>
                    {techs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select></label>
                <SubmitButton className="btn-outline">إسناد وإشعار الفني</SubmitButton>
              </form>
            </Panel>
          )}

          <Panel title="ملف التقرير (PDF أو صورة)">
            {b.resultFile ? (
              <p className="text-sm mb-3">تم رفع ملف التقرير. <a className="text-brand underline" href={`/api/files/${b.shareToken}`} target="_blank">عرض الملف</a></p>
            ) : <p className="text-sm text-muted mb-3">اختياري — لو الجهاز بيطلع تقرير جاهز، ارفعه هنا ليظهر للمريض مع النتيجة.</p>}
            {[...can.work, "RECEPTION"].includes(r) && (
              <form action={uploadReport} className="flex flex-wrap gap-2 items-center">
                <input type="hidden" name="bookingId" value={b.id} />
                <FileInput name="file" accept=".pdf,.jpg,.jpeg,.png" required />
                <SubmitButton className="btn-outline" pendingText="جاري الرفع…"><Upload size={15} /> رفع</SubmitButton>
              </form>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="المريض">
            <dl className="text-sm space-y-2">
              <div className="flex justify-between"><dt className="text-muted">الموبايل</dt><dd dir="ltr">{b.patient.phone}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">النوع / السن</dt><dd>{b.patient.gender === "M" ? "ذكر" : b.patient.gender === "F" ? "أنثى" : "—"}{age !== null && ` · ${age} سنة`}</dd></div>
              {b.address && <div><dt className="text-muted">العنوان</dt><dd>{b.address}</dd></div>}
              {b.notes && <div><dt className="text-muted">ملاحظات</dt><dd>{b.notes}</dd></div>}
            </dl>
            {can.patients.includes(r) && <Link href={`/dashboard/patients/${b.patientId}`} className="btn-outline w-full mt-4">ملف المريض وكشف الحساب</Link>}
          </Panel>

          <Panel title="الحساب">
            <dl className="text-sm space-y-1.5">
              <div className="flex justify-between"><dt className="text-muted">التحاليل</dt><dd className="tabular-nums">{egp(b.subtotal)}</dd></div>
              {b.homeFee > 0 && <div className="flex justify-between"><dt className="text-muted">زيارة منزلية</dt><dd className="tabular-nums">{egp(b.homeFee)}</dd></div>}
              {b.discount > 0 && <div className="flex justify-between"><dt className="text-muted">خصم</dt><dd className="tabular-nums">− {egp(b.discount)}</dd></div>}
              <div className="flex justify-between font-semibold pt-1.5 border-t border-line"><dt>الإجمالي</dt><dd className="tabular-nums">{egp(b.total)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">المدفوع</dt><dd className="tabular-nums">{egp(b.paid)}</dd></div>
              <div className={`flex justify-between font-semibold ${due > 0 ? "text-cap-red" : "text-cap-green"}`}><dt>{due > 0 ? "المتبقي" : due < 0 ? "مرتجع للمريض" : "خالص"}</dt><dd className="tabular-nums">{egp(Math.abs(due))}</dd></div>
            </dl>
            {can.collect.includes(r) && b.status !== "CANCELLED" && (
              <form action={addPayment} className="mt-4 pt-4 border-t border-line space-y-2">
                <input type="hidden" name="bookingId" value={b.id} />
                <div className="flex gap-2">
                  <input type="number" name="amount" min={1} required defaultValue={due > 0 ? due : undefined} className="input" inputMode="numeric" aria-label="المبلغ" placeholder="المبلغ" />
                  <select name="method" className="input w-32" aria-label="طريقة الدفع">
                    {Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div className="flex gap-2">
                  {can.money.includes(r) && (
                    <select name="kind" className="input w-28" aria-label="نوع العملية"><option value="pay">دفعة</option><option value="refund">استرداد</option></select>
                  )}
                  <SubmitButton className="btn-primary flex-1">تسجيل</SubmitButton>
                </div>
              </form>
            )}
            {(can.money.includes(r) || r === "RECEPTION") && !b.releasedAt && b.status !== "CANCELLED" && (
              <form action={updateDiscount} className="mt-3 flex gap-2">
                <input type="hidden" name="bookingId" value={b.id} />
                <input type="number" name="discount" min={0} defaultValue={b.discount} className="input" aria-label="الخصم" />
                <SubmitButton className="btn-outline">تعديل الخصم</SubmitButton>
              </form>
            )}
            {b.payments.length > 0 && (
              <ul className="mt-4 pt-3 border-t border-line text-xs space-y-1.5">
                {b.payments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2">
                    <span className="text-muted">{fmtDateTime(p.createdAt)} · {METHOD[p.method]}{p.receivedBy && ` · ${p.receivedBy.name}`}</span>
                    <span className={`tabular-nums font-medium ${p.amount < 0 ? "text-cap-red" : ""}`}>{egp(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

