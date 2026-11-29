import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { ageFrom, fmtDate, fmtDateTime, waLink } from "@/lib/format";
import { FLAG, refRange } from "@/lib/labels";
import { appUrl } from "@/lib/storage";
import { PrintSheet } from "@/components/PrintSheet";

export const metadata: Metadata = { title: "نتيجة التحاليل", robots: { index: false } };

export default async function ResultPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const b = await db.booking.findUnique({
    where: { shareToken: token },
    include: { lab: true, patient: true, items: { include: { test: true }, orderBy: { test: { category: "asc" } } } },
  });
  if (!b) notFound();
  if (!b.releasedAt) {
    return (
      <main className="min-h-screen grid place-items-center px-4 text-center">
        <div><h1 className="text-xl font-bold">النتيجة لم تُعتمد بعد</h1><p className="text-muted mt-2">سيتم إشعارك فور جاهزية النتيجة من {b.lab.name}.</p></div>
      </main>
    );
  }
  const age = ageFrom(b.patient.birthDate);
  const cats = [...new Set(b.items.map((i) => i.test.category))];
  const share = `نتيجة تحاليل ${b.patient.name} — ${b.lab.name}\n${appUrl()}/r/${b.shareToken}`;

  return (
    <PrintSheet lab={b.lab} title="تقرير نتائج التحاليل"
      actions={<>
        {b.resultFile && <a href={`/api/files/${b.shareToken}`} className="btn-outline" target="_blank">تحميل التقرير الأصلي</a>}
        <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noopener" className="btn-outline">مشاركة واتساب</a>
      </>}>
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2 text-sm mb-6 bg-[#F3F6F5] rounded-lg p-4">
        <div><dt className="text-[#5B6F70] text-xs">اسم المريض</dt><dd className="font-semibold">{b.patient.name}</dd></div>
        <div><dt className="text-[#5B6F70] text-xs">النوع / السن</dt><dd>{b.patient.gender === "M" ? "ذكر" : b.patient.gender === "F" ? "أنثى" : "—"}{age !== null ? ` · ${age} سنة` : ""}</dd></div>
        <div><dt className="text-[#5B6F70] text-xs">رقم الحجز</dt><dd className="tabular-nums">{b.number}</dd></div>
        <div><dt className="text-[#5B6F70] text-xs">تاريخ سحب العينة</dt><dd>{fmtDate(b.collectedAt ?? b.scheduledAt)}</dd></div>
        <div><dt className="text-[#5B6F70] text-xs">تاريخ الاعتماد</dt><dd>{fmtDateTime(b.releasedAt)}</dd></div>
      </dl>
      {cats.map((cat) => (
        <section key={cat} className="mb-5 break-inside-avoid">
          <h3 className="text-sm font-bold mb-1.5" style={{ color: b.lab.accentColor }}>{cat}</h3>
          <table className="w-full text-sm border-collapse">
            <thead><tr className="text-xs text-[#5B6F70] border-b border-[#D5E0DD]">
              <th className="text-start py-1.5 font-medium">التحليل</th><th className="text-start py-1.5 font-medium">النتيجة</th>
              <th className="text-start py-1.5 font-medium">الوحدة</th><th className="text-start py-1.5 font-medium">المعدل الطبيعي</th>
            </tr></thead>
            <tbody>
              {b.items.filter((i) => i.test.category === cat).map((i) => {
                const abnormal = i.flag && i.flag !== "NORMAL";
                return (
                  <tr key={i.id} className="border-b border-[#E9EFED] align-top">
                    <td className="py-2">{i.test.name}{i.comment && <div className="text-xs text-[#5B6F70]">{i.comment}</div>}</td>
                    <td className="py-2 font-semibold tabular-nums" dir="ltr" style={{ textAlign: "right", color: abnormal ? "#C4453B" : undefined }}>
                      {i.value ?? i.valueText ?? "—"} {abnormal && <span className="text-xs">({FLAG[i.flag!].label === "مرتفع" ? "H" : "L"})</span>}
                    </td>
                    <td className="py-2 text-[#5B6F70]" dir="ltr" style={{ textAlign: "right" }}>{i.test.unit ?? ""}</td>
                    <td className="py-2 text-[#5B6F70]" dir="ltr" style={{ textAlign: "right" }}>{refRange(i.test)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ))}
      <footer className="mt-10 pt-4 border-t border-[#D5E0DD] flex justify-between items-end gap-6 text-xs text-[#5B6F70]">
        <p className="max-w-sm">{b.lab.resultFooter}</p>
        {b.lab.doctorName && <div className="text-center"><div className="h-10" /><div className="border-t border-[#13282A] pt-1 text-[#13282A]">{b.lab.doctorName}</div></div>}
      </footer>
      <p className="text-[10px] text-[#93A7A6] mt-6 text-center no-print">
        رابط النتيجة خاص بك — لا تشاركه إلا مع طبيبك. <a className="underline" href={waLink(b.lab.whatsapp || b.lab.phone || "", `استفسار عن نتيجة حجز رقم ${b.number}`)}>تواصل مع المعمل</a>
      </p>
    </PrintSheet>
  );
}
