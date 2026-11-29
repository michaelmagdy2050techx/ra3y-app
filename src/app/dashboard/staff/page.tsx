import Link from "next/link";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { cairoYmd, monthRange, num } from "@/lib/format";
import { ROLE } from "@/lib/labels";
import { PageHeader, Panel, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { saveStaff, toggleStaff } from "@/app/actions/lab";

export const metadata = { title: "فريق العمل" };
const ROLES = ["LAB_ADMIN", "RECEPTION", "TECHNICIAN", "ACCOUNTANT"] as const;
const DESC: Record<(typeof ROLES)[number], string> = {
  LAB_ADMIN: "كل الصلاحيات واعتماد النتائج",
  RECEPTION: "الحجوزات والمرضى وتحصيل المدفوعات",
  TECHNICIAN: "قائمة الشغل وتسجيل النتائج وصرف المخزون",
  ACCOUNTANT: "الحسابات والمصروفات والمخزون",
};

export default async function Staff({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string }> }) {
  const { user, labId } = await requireStaff(can.admin);
  const sp = await searchParams;
  const staff = await db.user.findMany({ where: { labId, role: { in: [...ROLES] } }, orderBy: [{ active: "desc" }, { role: "asc" }, { name: "asc" }] });
  const { start, end } = monthRange(cairoYmd().slice(0, 7));
  const done = await db.bookingTest.groupBy({ by: ["technicianId"], where: { booking: { labId }, status: "DONE", completedAt: { gte: start, lt: end } }, _count: true });
  const dm = new Map(done.map((d) => [d.technicianId, d._count]));
  const editing = sp.edit ? staff.find((s) => s.id === sp.edit) : null;

  return (
    <>
      {sp.saved && <Notice>تم الحفظ.</Notice>}
      <PageHeader title="فريق العمل" sub="كل موظف بيدخل بحسابه وبيشوف الجزء الخاص بدوره بس" />
      <div className="grid xl:grid-cols-[1fr_360px] gap-6">
        <div className="panel overflow-x-auto h-fit">
          <table className="table">
            <thead><tr><th>الاسم</th><th>الدور</th><th>الموبايل</th><th>تحاليل أنجزها هذا الشهر</th><th>الحالة</th><th></th></tr></thead>
            <tbody>{staff.map((s) => (
              <tr key={s.id} className={s.active ? "" : "opacity-50"}>
                <td className="font-medium">{s.name}{s.id === user.id && <span className="chip ms-2">أنت</span>}</td>
                <td>{ROLE[s.role]}</td>
                <td dir="ltr" className="text-end">{s.phone}</td>
                <td className="tabular-nums">{s.role === "TECHNICIAN" || s.role === "LAB_ADMIN" ? num(dm.get(s.id) || 0) : "—"}</td>
                <td>{s.active ? <span className="chip">نشط</span> : <span className="chip">موقوف</span>}</td>
                <td className="whitespace-nowrap">
                  <Link href={`?edit=${s.id}`} className="text-sm text-brand me-3">تعديل</Link>
                  {s.id !== user.id && (
                    <form action={toggleStaff} className="inline"><input type="hidden" name="id" value={s.id} />
                      <button className="text-sm text-muted hover:text-ink">{s.active ? "إيقاف" : "تفعيل"}</button></form>
                  )}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <Panel title={editing ? `تعديل: ${editing.name}` : "إضافة موظف"} className="h-fit">
          <form action={saveStaff} className="space-y-3" key={editing?.id ?? "new"}>
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <label className="block"><span className="label">الاسم</span><input name="name" required defaultValue={editing?.name} className="input" /></label>
            <label className="block"><span className="label">الموبايل (للدخول)</span><input name="phone" required defaultValue={editing?.phone} className="input" dir="ltr" /></label>
            <fieldset className="space-y-1.5">
              <legend className="label">الدور</legend>
              {ROLES.map((r) => (
                <label key={r} className="flex items-start gap-2 text-sm rounded-lg border border-line p-2.5 has-[:checked]:border-brand has-[:checked]:bg-brand-soft/50">
                  <input type="radio" name="role" value={r} defaultChecked={(editing?.role ?? "RECEPTION") === r} className="mt-1" />
                  <span><b className="font-medium">{ROLE[r]}</b><span className="block text-xs text-muted">{DESC[r]}</span></span>
                </label>
              ))}
            </fieldset>
            <label className="block"><span className="label">{editing ? "كلمة مرور جديدة (اختياري)" : "كلمة المرور"}</span>
              <input name="password" type="text" minLength={editing ? 0 : 6} required={!editing} className="input" dir="ltr" autoComplete="new-password" /></label>
            <div className="flex gap-2"><SubmitButton className="btn-primary flex-1">{editing ? "حفظ" : "إضافة"}</SubmitButton>{editing && <Link href="?" className="btn-ghost">إلغاء</Link>}</div>
          </form>
        </Panel>
      </div>
    </>
  );
}
