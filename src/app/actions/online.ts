"use server";
import { redirect } from "next/navigation";
import type { VisitType } from "@prisma/client";
import { db } from "@/lib/db";
import { createSession, getUser, hashPassword } from "@/lib/auth";
import { createBooking, daySlots } from "@/lib/bookings";
import { cairoYmd, normPhone, validPhone } from "@/lib/format";
import type { FormState } from "./auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Online booking from the lab's public page. Signs the patient up on the fly when needed. */
export async function bookOnline(_: FormState, fd: FormData): Promise<FormState> {
  const lab = await db.lab.findUnique({ where: { slug: s(fd, "slug") } });
  if (!lab || lab.status === "SUSPENDED") return { error: "المعمل غير متاح للحجز حالياً" };
  const testIds = fd.getAll("testIds").map(String);
  if (!testIds.length) return { error: "اختر تحليلاً واحداً على الأقل" };
  const at = new Date(s(fd, "slot"));
  if (Number.isNaN(at.getTime())) return { error: "اختر موعداً" };
  const slot = (await daySlots(lab, cairoYmd(at))).find((x) => x.at.getTime() === at.getTime());
  if (!slot || slot.left <= 0) return { error: "الموعد غير متاح — اختر موعداً آخر" };
  const visitType = (s(fd, "visitType") || "LAB_VISIT") as VisitType;
  if (visitType === "HOME_VISIT" && !s(fd, "address")) return { error: "اكتب العنوان للزيارة المنزلية" };

  let user = await getUser();
  if (!user || user.role !== "PATIENT" || user.labId !== lab.id) {
    const name = s(fd, "name");
    const phone = normPhone(s(fd, "phone"));
    const password = s(fd, "password");
    if (name.length < 3) return { error: "اكتب اسمك بالكامل" };
    if (!validPhone(phone)) return { error: "رقم الموبايل غير صحيح — مثال: 01012345678" };
    if (password.length < 6) return { error: "اختر كلمة مرور 6 أحرف على الأقل لمتابعة نتيجتك" };
    const exists = await db.user.findUnique({ where: { labId_phone: { labId: lab.id, phone } } });
    if (exists) return { error: "الرقم ده عنده حساب بالفعل — سجّل الدخول الأول ثم احجز" };
    const file = await db.patient.findUnique({ where: { labId_phone: { labId: lab.id, phone } } });
    if (file) return { error: "الرقم ده له ملف في المعمل بالفعل — اطلب من الاستقبال تفعيل حسابك، أو احجز بالتليفون" };
    const passwordHash = await hashPassword(password);
    const created = await db.$transaction(async (tx) => {
      const u = await tx.user.create({ data: { labId: lab.id, role: "PATIENT", name, phone, passwordHash } });
      await tx.patient.create({ data: { labId: lab.id, userId: u.id, name, phone, gender: s(fd, "gender") || null } });
      return u;
    });
    await createSession(created.id);
    user = await db.user.findUniqueOrThrow({ where: { id: created.id }, include: { lab: true, patient: true } });
  }
  const patient = user.patient ?? (await db.patient.findFirst({ where: { userId: user.id } }));
  if (!patient) return { error: "تعذر العثور على ملف المريض" };

  let booking;
  try {
    booking = await createBooking({
      labId: lab.id, patientId: patient.id, testIds, scheduledAt: at, visitType,
      address: s(fd, "address"), source: "ONLINE", notes: s(fd, "notes"),
    });
  } catch (e) {
    return { error: (e as Error).message };
  }
  redirect(`/l/${lab.slug}/me/bookings/${booking.id}?new=1`);
}
