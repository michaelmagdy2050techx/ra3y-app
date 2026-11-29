"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Role, SampleType } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff, can, hashPassword, getUser } from "@/lib/auth";
import { normPhone, validPhone } from "@/lib/format";
import { saveUpload } from "@/lib/storage";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const numOrNull = (v: string) => (v === "" ? null : Number(v));
const SAMPLES: SampleType[] = ["EDTA", "SERUM", "CITRATE", "HEPARIN", "FLUORIDE", "URINE", "STOOL", "SWAB", "OTHER"];
const STAFF_ROLES: Role[] = ["LAB_ADMIN", "RECEPTION", "TECHNICIAN", "ACCOUNTANT"];

export async function saveTest(fd: FormData) {
  const { labId } = await requireStaff(can.admin);
  const id = s(fd, "id");
  const data = {
    code: s(fd, "code").toUpperCase(), name: s(fd, "name"), category: s(fd, "category") || "عام",
    sampleType: (SAMPLES.includes(s(fd, "sampleType") as SampleType) ? s(fd, "sampleType") : "SERUM") as SampleType,
    price: Math.max(0, Math.round(Number(s(fd, "price")) || 0)), turnaroundHrs: Math.max(1, Math.round(Number(s(fd, "turnaroundHrs")) || 24)),
    unit: s(fd, "unit") || null, refLow: numOrNull(s(fd, "refLow")), refHigh: numOrNull(s(fd, "refHigh")),
    refText: s(fd, "refText") || null, instructions: s(fd, "instructions") || null, active: fd.get("active") !== null,
  };
  if (!data.code || !data.name) throw new Error("الكود والاسم مطلوبين");
  const dup = await db.test.findFirst({ where: { labId, code: data.code, NOT: id ? { id } : undefined } });
  if (dup) throw new Error("الكود مستخدم لتحليل آخر");
  if (id) await db.test.updateMany({ where: { id, labId }, data });
  else await db.test.create({ data: { ...data, labId } });
  revalidatePath("/dashboard/tests");
  redirect("/dashboard/tests?saved=1");
}

export async function saveStaff(fd: FormData) {
  const { user, labId } = await requireStaff(can.admin);
  const id = s(fd, "id");
  const phone = normPhone(s(fd, "phone"));
  const role = s(fd, "role") as Role;
  if (!STAFF_ROLES.includes(role)) throw new Error("دور غير صالح");
  if (!validPhone(phone)) throw new Error("رقم الموبايل غير صحيح");
  const pass = s(fd, "password");
  const clash = await db.user.findFirst({ where: { labId, phone, NOT: id ? { id } : undefined } });
  if (clash) throw new Error("الرقم مستخدم لحساب آخر في المعمل");
  if (id) {
    if (id === user.id && role !== "LAB_ADMIN") throw new Error("لا يمكنك تغيير دورك بنفسك");
    await db.user.updateMany({
      where: { id, labId, role: { in: STAFF_ROLES } },
      data: { name: s(fd, "name"), phone, role, email: s(fd, "email") || null, ...(pass ? { passwordHash: await hashPassword(pass) } : {}) },
    });
  } else {
    if (pass.length < 6) throw new Error("كلمة المرور 6 أحرف على الأقل");
    const lab = await db.lab.findUniqueOrThrow({ where: { id: labId } });
    const limit = { BASIC: 5, PRO: 15, ENTERPRISE: 1000 }[lab.plan];
    const count = await db.user.count({ where: { labId, role: { in: STAFF_ROLES }, active: true } });
    if (count >= limit) throw new Error(`باقة المعمل تسمح بـ ${limit} مستخدمين فقط — رقّي الباقة`);
    await db.user.create({ data: { labId, role, name: s(fd, "name"), phone, email: s(fd, "email") || null, passwordHash: await hashPassword(pass) } });
  }
  revalidatePath("/dashboard/staff");
  redirect("/dashboard/staff?saved=1");
}

export async function toggleStaff(fd: FormData) {
  const { user, labId } = await requireStaff(can.admin);
  const id = s(fd, "id");
  if (id === user.id) throw new Error("لا يمكنك إيقاف حسابك");
  const u = await db.user.findFirst({ where: { id, labId, role: { in: STAFF_ROLES } } });
  if (!u) throw new Error("غير موجود");
  await db.user.update({ where: { id }, data: { active: !u.active } });
  if (u.active) await db.session.deleteMany({ where: { userId: id } });
  revalidatePath("/dashboard/staff");
}

export async function saveSettings(fd: FormData) {
  const { labId } = await requireStaff(can.admin);
  const int = (k: string, d: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(s(fd, k)) || d)));
  const logo = fd.get("logo") as File | null;
  let logoUrl: string | undefined;
  if (logo && logo.size) logoUrl = `/api/logo/${await saveUpload(logo, ["png", "jpg", "jpeg", "webp"])}`;
  const color = s(fd, "accentColor");
  await db.lab.update({
    where: { id: labId },
    data: {
      name: s(fd, "name"), phone: s(fd, "phone") || null, whatsapp: normPhone(s(fd, "whatsapp")) || null,
      address: s(fd, "address") || null, city: s(fd, "city") || null,
      accentColor: /^#[0-9a-f]{6}$/i.test(color) ? color : undefined,
      workStart: int("workStart", 8, 0, 23), workEnd: int("workEnd", 22, 1, 24), slotMinutes: int("slotMinutes", 30, 10, 120),
      slotCapacity: int("slotCapacity", 4, 1, 50), homeVisitFee: int("homeVisitFee", 0, 0, 100000),
      homeVisits: fd.get("homeVisits") !== null, autoConfirm: fd.get("autoConfirm") !== null,
      doctorName: s(fd, "doctorName") || null, resultFooter: s(fd, "resultFooter") || null,
      ...(logoUrl ? { logoUrl } : {}),
    },
  });
  revalidatePath("/dashboard/settings");
  redirect("/dashboard/settings?saved=1");
}

export async function markAllRead() {
  const u = await getUser();
  if (!u) return;
  await db.notification.updateMany({ where: { userId: u.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/", "layout");
}

export async function openNotification(fd: FormData) {
  const u = await getUser();
  if (!u) redirect("/login");
  const n = await db.notification.findFirst({ where: { id: s(fd, "id"), userId: u.id } });
  if (!n) return;
  if (!n.readAt) await db.notification.update({ where: { id: n.id }, data: { readAt: new Date() } });
  redirect(n.link || "/");
}
