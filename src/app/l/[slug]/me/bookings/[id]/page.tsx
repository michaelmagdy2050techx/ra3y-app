import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, Printer, Download } from "lucide-react";
import { requirePatient } from "@/lib/auth";
import { db } from "@/lib/db";
import { egp, fmtDateTime, waLink } from "@/lib/format";
import { FLAG, STATUS, STATUS_FLOW, refRange } from "@/lib/labels";
import { appUrl } from "@/lib/storage";
import { Tube, Notice } from "@/components/ui";

export const metadata = { title: "تفاصيل الحجز" };

export default async function MyBooking({ params, searchParams }: { params: Promise<{ slug: string; id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { slug, id } = await params;
  const sp = await searchParams;
  const { patient, lab } = await requirePatient(slug);
  const b = await db.booking.findFirst({ where: { id, patientId: patient.id }, include: { items: { include: { test: true } } } });
  if (!b) notFound();
  const step = STATUS_FLOW.indexOf(b.status);
  const share = `نتيجة تحاليلي من ${lab.name}:\n${appUrl()}/r/${b.shareToken}`;
  const instr = [...new Set(b.items.map((i) => i.test.instructions).filter(Boolean))];

  return (
    <main className="max-w-3xl mx-auto px-4 py-8">
      {sp.new && <Notice>{b.status === "CONFIRMED" ? "تم تأكيد حجزك." : "تم استلام طلب الحجز، وهيوصلك إشعار أول ما المعمل يأكده."}</Notice>}
      <Link href={`/l/${slug}/me`} className="text-sm text-brand">حجوزاتي</Link>
      <div className="flex items-start justify-between gap-3 mt-2 mb-6">
        <div><h1 className="text-2xl font-bold">حجز رقم {b.number}</h1><p className="text-muted text-sm">{fmtDateTime(b.scheduledAt)} · {b.visitType === "HOME_VISIT" ? "زيارة منزلية" : "في المعمل"}</p></div>
        <Tube cap={STATUS[b.status].cap}>{STATUS[b.status].label}</Tube>
      </div>

      {b.status !== "CANCELLED" && (
        <ol className="panel p-4 mb-6 space-y-3" aria-label="مراحل الحجز">
          {STATUS_FLOW.map((s, i) => (
            <li key={s} className="flex items-center gap-3 text-sm">
              <span className={`h-3 w-3 rounded-full ${i <= step ? "" : "bg-line"}`} style={i <= step ? { background: `rgb(var(--cap-${STATUS[s].cap}))` } : undefined} />
              <span className={i === step ? "font-semibold" : i < step ? "" : "text-muted"}>{STATUS[s].label}</span>
            </li>
          ))}
        </ol>
      )}

      {instr.length > 0 && !b.releasedAt && (
        <div className="mb-6 text-sm rounded-lg bg-cap-gold/10 border border-cap-gold/30 p-4">
          <b>قبل التحليل:</b><ul className="list-disc ps-5 mt-1">{instr.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}

      {b.releasedAt ? (
        <section className="panel mb-6">
          <div className="panel-head"><h2 className="panel-title">النتيجة</h2></div>
          <ul className="divide-y divide-line/70">
            {b.items.map((i) => (
              <li key={i.id} className="px-5 py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0"><div className="text-sm font-medium">{i.test.name}</div><div className="text-xs text-muted" dir="ltr" style={{ textAlign: "right" }}>المعدل: {refRange(i.test)} {i.test.unit}</div></div>
                <span className="font-bold tabular-nums" dir="ltr">{i.value ?? i.valueText ?? "—"} <span className="text-xs font-normal text-muted">{i.value !== null && i.test.unit}</span></span>
                {i.flag && <Tube cap={FLAG[i.flag].cap}>{FLAG[i.flag].label}</Tube>}
              </li>
            ))}
          </ul>
          <div className="p-4 border-t border-line flex flex-wrap gap-2">
            <Link href={`/r/${b.shareToken}`} target="_blank" className="btn-primary"><Printer size={16} /> التقرير الكامل / PDF</Link>
            <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noopener" className="btn-outline"><MessageCircle size={16} /> ابعتها واتساب</a>
            {b.resultFile && <a href={`/api/files/${b.shareToken}`} target="_blank" className="btn-outline"><Download size={16} /> تقرير الجهاز</a>}
          </div>
          <p className="px-5 pb-4 text-xs text-muted">النتيجة لازم يفسرها الدكتور المعالج.</p>
        </section>
      ) : (
        <section className="panel p-5 mb-6">
          <h2 className="panel-title mb-3">التحاليل المطلوبة</h2>
          <ul className="text-sm space-y-1.5">{b.items.map((i) => <li key={i.id} className="flex justify-between"><span>{i.test.name}</span><span className="tabular-nums">{egp(i.price)}</span></li>)}</ul>
          <p className="text-xs text-muted mt-3">هيوصلك إشعار أول ما النتيجة تتعتمد.</p>
        </section>
      )}

      <section className="panel p-5 text-sm">
        <dl className="space-y-1.5">
          {b.homeFee > 0 && <div className="flex justify-between"><dt className="text-muted">زيارة منزلية</dt><dd>{egp(b.homeFee)}</dd></div>}
          {b.discount > 0 && <div className="flex justify-between"><dt className="text-muted">خصم</dt><dd>− {egp(b.discount)}</dd></div>}
          <div className="flex justify-between font-semibold"><dt>الإجمالي</dt><dd>{egp(b.total)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">المدفوع</dt><dd>{egp(b.paid)}</dd></div>
        </dl>
        {lab.whatsapp && <a href={waLink(lab.whatsapp, `استفسار عن حجز رقم ${b.number}`)} target="_blank" rel="noopener" className="btn-ghost mt-3 -ms-3"><MessageCircle size={16} /> كلّم المعمل</a>}
      </section>
    </main>
  );
}
