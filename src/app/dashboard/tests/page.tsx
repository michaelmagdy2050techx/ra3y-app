import Link from "next/link";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { egp } from "@/lib/format";
import { SAMPLE, refRange } from "@/lib/labels";
import { PageHeader, Panel, Empty, Notice, CapDot } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { saveTest } from "@/app/actions/lab";
import type { SampleType } from "@prisma/client";

export const metadata = { title: "التحاليل والأسعار" };

export default async function Tests({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string; q?: string }> }) {
  const { labId } = await requireStaff(can.admin);
  const sp = await searchParams;
  const q = (sp.q || "").trim();
  const tests = await db.test.findMany({
    where: { labId, ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { code: { contains: q, mode: "insensitive" } }, { category: { contains: q } }] } : {}) },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
  const editing = sp.edit && sp.edit !== "new" ? await db.test.findFirst({ where: { id: sp.edit, labId } }) : null;
  const showForm = sp.edit === "new" || !!editing;
  const categories = [...new Set(tests.map((t) => t.category))];

  return (
    <>
      {sp.saved && <Notice>تم حفظ التحليل.</Notice>}
      <PageHeader title="التحاليل والأسعار" sub="القائمة اللي بتظهر للمرضى في الحجز الأونلاين، ومعاها المعدلات الطبيعية اللي بتتحسب عليها النتايج"
        actions={<Link href="?edit=new" className="btn-primary">إضافة تحليل</Link>} />
      <div className={`grid gap-6 ${showForm ? "xl:grid-cols-[1fr_380px]" : ""}`}>
        <div className="min-w-0">
          <form className="mb-4 flex gap-2"><input name="q" defaultValue={q} placeholder="بحث بالاسم أو الكود أو القسم" className="input max-w-sm" /><button className="btn-outline">بحث</button></form>
          <div className="panel overflow-x-auto">
            {tests.length === 0 ? <Empty title="لا توجد تحاليل" action={<Link href="?edit=new" className="btn-primary">إضافة أول تحليل</Link>} /> : (
              <table className="table">
                <thead><tr><th>الكود</th><th>التحليل</th><th>القسم</th><th>العينة</th><th>المعدل الطبيعي</th><th>مدة النتيجة</th><th>السعر</th><th></th></tr></thead>
                <tbody>{tests.map((t) => (
                  <tr key={t.id} className={t.active ? "" : "opacity-50"}>
                    <td dir="ltr" className="text-end font-medium">{t.code}</td>
                    <td>{t.name}{!t.active && <span className="chip ms-2">موقوف</span>}</td>
                    <td className="text-muted">{t.category}</td>
                    <td><span className="inline-flex items-center gap-1.5 text-xs"><CapDot cap={SAMPLE[t.sampleType].cap} />{SAMPLE[t.sampleType].label}</span></td>
                    <td dir="ltr" className="text-end text-xs text-muted whitespace-nowrap">{refRange(t)} {t.unit}</td>
                    <td className="text-muted whitespace-nowrap">{t.turnaroundHrs} ساعة</td>
                    <td className="tabular-nums font-medium whitespace-nowrap">{egp(t.price)}</td>
                    <td><Link href={`?edit=${t.id}`} className="text-sm text-brand">تعديل</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </div>
        </div>
        {showForm && (
          <Panel title={editing ? `تعديل ${editing.code}` : "تحليل جديد"} className="h-fit xl:sticky xl:top-20">
            <form action={saveTest} className="space-y-3" key={editing?.id ?? "new"}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <div className="grid grid-cols-[110px_1fr] gap-3">
                <label><span className="label">الكود</span><input name="code" required defaultValue={editing?.code} className="input" dir="ltr" /></label>
                <label><span className="label">الاسم</span><input name="name" required defaultValue={editing?.name} className="input" /></label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label><span className="label">القسم</span><input name="category" list="cats" defaultValue={editing?.category} className="input" />
                  <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></label>
                <label><span className="label">نوع العينة</span>
                  <select name="sampleType" defaultValue={editing?.sampleType ?? "SERUM"} className="input">
                    {(Object.keys(SAMPLE) as SampleType[]).map((k) => <option key={k} value={k}>{SAMPLE[k].label}</option>)}
                  </select></label>
                <label><span className="label">السعر (ج.م)</span><input type="number" min={0} name="price" required defaultValue={editing?.price} className="input" /></label>
                <label><span className="label">مدة النتيجة (ساعة)</span><input type="number" min={1} name="turnaroundHrs" defaultValue={editing?.turnaroundHrs ?? 24} className="input" /></label>
              </div>
              <fieldset className="rounded-lg border border-line p-3 space-y-3">
                <legend className="text-sm font-medium px-1">المعدل الطبيعي</legend>
                <div className="grid grid-cols-3 gap-2">
                  <label><span className="label text-xs">من</span><input name="refLow" inputMode="decimal" defaultValue={editing?.refLow ?? ""} className="input" dir="ltr" /></label>
                  <label><span className="label text-xs">إلى</span><input name="refHigh" inputMode="decimal" defaultValue={editing?.refHigh ?? ""} className="input" dir="ltr" /></label>
                  <label><span className="label text-xs">الوحدة</span><input name="unit" defaultValue={editing?.unit ?? ""} className="input" dir="ltr" /></label>
                </div>
                <label className="block"><span className="label text-xs">أو نتيجة نصية (للتحاليل غير الرقمية)</span><input name="refText" defaultValue={editing?.refText ?? ""} placeholder="مثال: سلبي" className="input" /></label>
              </fieldset>
              <label className="block"><span className="label">تعليمات للمريض</span><input name="instructions" defaultValue={editing?.instructions ?? ""} placeholder="مثال: صيام 8 ساعات" className="input" /></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={editing?.active ?? true} /> متاح للحجز</label>
              <div className="flex gap-2"><SubmitButton className="btn-primary flex-1">حفظ</SubmitButton><Link href="/dashboard/tests" className="btn-ghost">إلغاء</Link></div>
            </form>
          </Panel>
        )}
      </div>
    </>
  );
}
