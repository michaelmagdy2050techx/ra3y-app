"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { LabStatus, Plan } from "@prisma/client";
import { db } from "@/lib/db";
import { requireSuperAdmin, hashPassword } from "@/lib/auth";
import { normPhone, validPhone } from "@/lib/format";
import type { FormState } from "./auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const PLANS: Plan[] = ["BASIC", "PRO", "ENTERPRISE"];
const STATUSES: LabStatus[] = ["TRIAL", "ACTIVE", "SUSPENDED"];

/** Default test catalogue a new lab starts with (editable afterwards). */
const STARTER: [string, string, string, "EDTA" | "SERUM" | "FLUORIDE" | "URINE" | "CITRATE", number, string | null, number | null, number | null, string | null][] = [
  ["CBC", "صورة دم كاملة (CBC)", "دم", "EDTA", 150, "g/dL", 12, 16, null],
  ["FBS", "سكر صائم", "سكر", "FLUORIDE", 50, "mg/dL", 70, 100, null],
  ["HBA1C", "السكر التراكمي HbA1c", "سكر", "EDTA", 220, "%", 4, 5.7, null],
  ["ALT", "إنزيم الكبد ALT", "وظائف كبد", "SERUM", 70, "U/L", 0, 41, null],
  ["CREAT", "كرياتينين", "وظائف كلى", "SERUM", 70, "mg/dL", 0.7, 1.3, null],
  ["TSH", "هرمون الغدة الدرقية TSH", "هرمونات", "SERUM", 200, "µIU/mL", 0.4, 4, null],
  ["URINE", "تحليل بول كامل", "بول وبراز", "URINE", 50, null, null, null, "طبيعي"],
];

export async function createLab(_: FormState, fd: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const slug = s(fd, "slug").toLowerCase();
  const name = s(fd, "name");
  const phone = normPhone(s(fd, "adminPhone"));
  const pass = s(fd, "adminPassword");
  if (!/^[a-z0-9-]{3,30}$/.test(slug)) return { error: "رابط المعمل: حروف إنجليزية صغيرة وأرقام وشرطة فقط (3–30)" };
  if (!name) return { error: "اكتب اسم المعمل" };
  if (!validPhone(phone)) return { error: "موبايل المدير غير صحيح" };
  if (pass.length < 6) return { error: "كلمة مرور المدير 6 أحرف على الأقل" };
  if (await db.lab.findUnique({ where: { slug } })) return { error: "الرابط مستخدم لمعمل آخر" };
  const plan = PLANS.includes(s(fd, "plan") as Plan) ? (s(fd, "plan") as Plan) : "BASIC";
  const trialDays = Math.max(0, Number(s(fd, "trialDays")) || 14);

  const lab = await db.lab.create({
    data: {
      slug, name, plan, status: "TRIAL", monthlyFee: Math.max(0, Number(s(fd, "monthlyFee")) || 0),
      phone: s(fd, "phone") || null, city: s(fd, "city") || null, whatsapp: phone,
      subscriptionEnds: new Date(Date.now() + trialDays * 864e5),
      users: { create: { role: "LAB_ADMIN", name: s(fd, "adminName") || "مدير المعمل", phone, passwordHash: await hashPassword(pass) } },
      tests: { create: STARTER.map(([code, n, category, sampleType, price, unit, refLow, refHigh, refText]) => ({ code, name: n, category, sampleType, price, unit, refLow, refHigh, refText })) },
    },
  });
  redirect(`/admin/labs/${lab.id}?created=1`);
}

export async function updateLab(fd: FormData) {
  await requireSuperAdmin();
  const id = s(fd, "id");
  const end = s(fd, "subscriptionEnds");
  await db.lab.update({
    where: { id },
    data: {
      status: STATUSES.includes(s(fd, "status") as LabStatus) ? (s(fd, "status") as LabStatus) : undefined,
      plan: PLANS.includes(s(fd, "plan") as Plan) ? (s(fd, "plan") as Plan) : undefined,
      monthlyFee: Math.max(0, Number(s(fd, "monthlyFee")) || 0),
      subscriptionEnds: end ? new Date(end) : null,
    },
  });
  revalidatePath(`/admin/labs/${id}`);
}

/** Record a subscription payment and extend the subscription by N months. */
export async function recordSubscription(fd: FormData) {
  await requireSuperAdmin();
  const lab = await db.lab.findUniqueOrThrow({ where: { id: s(fd, "id") } });
  const months = Math.max(1, Math.round(Number(s(fd, "months")) || 1));
  const amount = Math.max(0, Math.round(Number(s(fd, "amount")) || lab.monthlyFee * months));
  const from = lab.subscriptionEnds && lab.subscriptionEnds > new Date() ? lab.subscriptionEnds : new Date();
  const ends = new Date(from);
  ends.setMonth(ends.getMonth() + months);
  await db.$transaction([
    db.subscriptionPayment.create({ data: { labId: lab.id, amount, months, note: s(fd, "note") || null } }),
    db.lab.update({ where: { id: lab.id }, data: { subscriptionEnds: ends, status: "ACTIVE" } }),
  ]);
  revalidatePath(`/admin/labs/${lab.id}`);
}

export async function resetLabAdmin(fd: FormData) {
  await requireSuperAdmin();
  const lab = await db.lab.findUniqueOrThrow({ where: { id: s(fd, "id") } });
  const pass = s(fd, "password");
  if (pass.length < 6) throw new Error("كلمة المرور 6 أحرف على الأقل");
  const admin = await db.user.findFirst({ where: { labId: lab.id, role: "LAB_ADMIN" }, orderBy: { createdAt: "asc" } });
  if (!admin) throw new Error("لا يوجد مدير");
  await db.user.update({ where: { id: admin.id }, data: { passwordHash: await hashPassword(pass), active: true } });
  await db.session.deleteMany({ where: { userId: admin.id } });
  revalidatePath(`/admin/labs/${lab.id}`);
}
