import { db } from "@/lib/db";
import { egp, fmtDateTime } from "@/lib/format";
import { METHOD } from "@/lib/labels";
import { PrintSheet } from "./PrintSheet";

type B = NonNullable<Awaited<ReturnType<typeof db.booking.findFirst<{ include: { lab: true; patient: true; items: { include: { test: true } }; payments: true } }>>>>;
export function InvoiceSheet({ b }: { b: B }) {
  return (
    <PrintSheet lab={b.lab} title={`فاتورة رقم ${b.number}`}>
      <div className="flex justify-between text-sm mb-5">
        <div><div className="text-xs text-[#5B6F70]">المريض</div><div className="font-semibold">{b.patient.name}</div><div dir="ltr" style={{ textAlign: "right" }}>{b.patient.phone}</div></div>
        <div className="text-end"><div className="text-xs text-[#5B6F70]">التاريخ</div><div>{fmtDateTime(b.createdAt)}</div></div>
      </div>
      <table className="w-full text-sm border-collapse mb-4">
        <thead><tr className="border-b border-[#D5E0DD] text-xs text-[#5B6F70]"><th className="text-start py-2 font-medium">البيان</th><th className="text-end py-2 font-medium">المبلغ</th></tr></thead>
        <tbody>
          {b.items.map((i) => <tr key={i.id} className="border-b border-[#E9EFED]"><td className="py-2">{i.test.name}</td><td className="py-2 text-end tabular-nums">{egp(i.price)}</td></tr>)}
          {b.homeFee > 0 && <tr className="border-b border-[#E9EFED]"><td className="py-2">رسوم زيارة منزلية</td><td className="py-2 text-end tabular-nums">{egp(b.homeFee)}</td></tr>}
        </tbody>
      </table>
      <dl className="ms-auto max-w-[280px] text-sm space-y-1">
        {b.discount > 0 && <div className="flex justify-between"><dt>خصم</dt><dd className="tabular-nums">− {egp(b.discount)}</dd></div>}
        <div className="flex justify-between font-bold text-base border-t border-[#13282A] pt-1"><dt>الإجمالي</dt><dd className="tabular-nums">{egp(b.total)}</dd></div>
        <div className="flex justify-between"><dt>المدفوع</dt><dd className="tabular-nums">{egp(b.paid)}</dd></div>
        <div className="flex justify-between font-semibold"><dt>المتبقي</dt><dd className="tabular-nums">{egp(Math.max(0, b.total - b.paid))}</dd></div>
      </dl>
      {b.payments.length > 0 && (
        <p className="text-xs text-[#5B6F70] mt-6">المدفوعات: {b.payments.map((p) => `${egp(p.amount)} (${METHOD[p.method]})`).join("، ")}</p>
      )}
    </PrintSheet>
  );
}
