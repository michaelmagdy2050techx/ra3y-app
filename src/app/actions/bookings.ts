"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { BookingStatus, PaymentMethod, VisitType } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff, can, STAFF } from "@/lib/auth";
import { cairoToUtc, cairoYmd, fmtDateTime, normPhone, validPhone } from "@/lib/format";
import { afterItemSaved, computeFlag, createBooking, syncPaid } from "@/lib/bookings";
import { notifyUsers } from "@/lib/notify";
import { saveUpload } from "@/lib/storage";
import type { FormState } from "./auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const METHODS: PaymentMethod[] = ["CASH", "CARD", "WALLET", "INSTAPAY"];

async function ownBooking(labId: string, id: string) {
  const b = await db.booking.findFirst({ where: { id, labId }, include: { patient: true, lab: true, items: true } });
  if (!b) throw new Error("الحجز غير موجود");
  return b;
}

export async function createWalkIn(_: FormState, fd: FormData): Promise<FormState> {
  const { user, labId } = await requireStaff(can.bookings);
  const phone = normPhone(s(fd, "phone"));
  const name = s(fd, "name");
  if (!validPhone(phone)) return { error: "رقم الموبايل غير صحيح" };
  if (name.length < 3) return { error: "اكتب اسم المريض بالكامل" };
  const testIds = fd.getAll("testIds").map(String);
  if (!testIds.length) return { error: "اختر تحليلاً واحداً على الأقل" };
  const date = s(fd, "date") || cairoYmd();
  const [hh, mm] = (s(fd, "time") || "09:00").split(":").map(Number);
  const birth = s(fd, "birthDate");

  const patient = await db.patient.upsert({
    where: { labId_phone: { labId, phone } },
    update: { name, gender: s(fd, "gender") || undefined, birthDate: birth ? new Date(birth) : undefined },
    create: { labId, phone, name, gender: s(fd, "gender") || null, birthDate: birth ? new Date(birth) : null },
  });
  let booking;
  try {
    booking = await createBooking({
      labId, patientId: patient.id, testIds, scheduledAt: cairoToUtc(date, hh, mm),
      visitType: (s(fd, "visitType") || "LAB_VISIT") as VisitType, address: s(fd, "address"),
      source: "WALK_IN", discount: Number(s(fd, "discount")) || 0, notes: s(fd, "notes"), actorId: user.id,
    });
  } catch (e) {
    return { error: (e as Error).message };
  }
  const pay = Math.min(Math.max(0, Math.round(Number(s(fd, "payNow")) || 0)), booking.total);
  if (pay > 0) {
    const method = METHODS.includes(s(fd, "method") as PaymentMethod) ? (s(fd, "method") as PaymentMethod) : "CASH";
    await db.payment.create({ data: { labId, bookingId: booking.id, amount: pay, method, receivedById: user.id } });
    await syncPaid(booking.id);
  }
  redirect(`/dashboard/bookings/${booking.id}?created=1`);
}

const TRANSITIONS: Partial<Record<BookingStatus, { roles: typeof STAFF; from: BookingStatus[] }>> = {
  CONFIRMED: { roles: can.bookings, from: ["PENDING"] },
  SAMPLE_COLLECTED: { roles: [...can.bookings, "TECHNICIAN"], from: ["CONFIRMED", "PENDING"] },
  DELIVERED: { roles: can.bookings, from: ["READY"] },
  CANCELLED: { roles: can.bookings, from: ["PENDING", "CONFIRMED", "SAMPLE_COLLECTED"] },
};

export async function setStatus(fd: FormData) {
  const to = s(fd, "status") as BookingStatus;
  const rule = TRANSITIONS[to];
  if (!rule) throw new Error("حالة غير صالحة");
  const { labId } = await requireStaff(rule.roles);
  const b = await ownBooking(labId, s(fd, "id"));
  if (!rule.from.includes(b.status)) throw new Error("لا يمكن تغيير الحالة من الحالة الحالية");
  await db.booking.update({
    where: { id: b.id },
    data: {
      status: to,
      confirmedAt: to === "CONFIRMED" ? new Date() : undefined,
      collectedAt: to === "SAMPLE_COLLECTED" ? new Date() : undefined,
    },
  });
  if (b.patient.userId && (to === "CONFIRMED" || to === "CANCELLED")) {
    await notifyUsers(labId, [b.patient.userId], {
      kind: "booking",
      title: to === "CONFIRMED" ? "تم تأكيد حجزك" : "تم إلغاء الحجز",
      body: to === "CONFIRMED"
        ? `${b.lab.name} — موعدك ${fmtDateTime(b.scheduledAt)}، رقم الحجز ${b.number}`
        : `تم إلغاء الحجز رقم ${b.number}. للاستفسار تواصل مع المعمل.`,
      link: `/l/${b.lab.slug}/me/bookings/${b.id}`,
    });
  }
  if (to === "SAMPLE_COLLECTED") {
    const techIds = [...new Set(b.items.map((i) => i.technicianId).filter(Boolean))] as string[];
    if (techIds.length)
      await notifyUsers(labId, techIds, { kind: "work", title: `عينة جاهزة للتحليل — حجز #${b.number}`, body: b.patient.name, link: `/dashboard/work` });
  }
  revalidatePath(`/dashboard/bookings/${b.id}`);
}

export async function assignTech(fd: FormData) {
  const { user, labId } = await requireStaff([...can.bookings, "TECHNICIAN"]);
  const b = await ownBooking(labId, s(fd, "bookingId"));
  const techId = s(fd, "technicianId") || null;
  if (user.role === "TECHNICIAN") {
    // technicians can only claim unassigned work for themselves
    const free = b.items.filter((i) => !i.technicianId && i.status !== "DONE").map((i) => i.id);
    await db.bookingTest.updateMany({ where: { id: { in: free } }, data: { technicianId: user.id } });
    revalidatePath("/dashboard/work");
    return;
  }
  if (techId) {
    const t = await db.user.findFirst({ where: { id: techId, labId, role: { in: ["TECHNICIAN", "LAB_ADMIN"] } } });
    if (!t) throw new Error("فني غير صالح");
  }
  const itemIds = fd.getAll("itemIds").map(String);
  const targets = itemIds.length ? b.items.filter((i) => itemIds.includes(i.id)) : b.items.filter((i) => i.status !== "DONE");
  await db.bookingTest.updateMany({ where: { id: { in: targets.map((i) => i.id) } }, data: { technicianId: techId } });
  if (techId)
    await notifyUsers(labId, [techId], {
      kind: "work", title: `تم إسناد تحاليل لك — حجز #${b.number}`, body: `${b.patient.name} — ${targets.length} تحليل`, link: `/dashboard/work`,
    });
  revalidatePath(`/dashboard/bookings/${b.id}`);
}

export async function saveResults(fd: FormData) {
  const { user, labId } = await requireStaff(can.work);
  const b = await ownBooking(labId, s(fd, "bookingId"));
  if (["PENDING", "CANCELLED"].includes(b.status)) throw new Error("لا يمكن تسجيل نتائج لهذا الحجز");
  const items = await db.bookingTest.findMany({ where: { bookingId: b.id }, include: { test: true } });
  for (const it of items) {
    if (!fd.has(`value_${it.id}`) && !fd.has(`text_${it.id}`)) continue;
    if (user.role === "TECHNICIAN" && it.technicianId && it.technicianId !== user.id) continue;
    if (b.releasedAt && user.role !== "LAB_ADMIN") continue;
    const raw = s(fd, `value_${it.id}`).replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace("٫", ".");
    const value = raw === "" ? null : Number(raw);
    const valueText = s(fd, `text_${it.id}`) || null;
    const comment = s(fd, `comment_${it.id}`) || null;
    const has = (value !== null && !Number.isNaN(value)) || !!valueText;
    await db.bookingTest.update({
      where: { id: it.id },
      data: {
        value: value !== null && !Number.isNaN(value) ? value : null,
        valueText, comment,
        flag: computeFlag(value, it.test.refLow, it.test.refHigh),
        status: has ? "DONE" : it.status === "DONE" ? "IN_PROGRESS" : it.status,
        completedAt: has ? it.completedAt ?? new Date() : null,
        technicianId: it.technicianId ?? user.id,
      },
    });
  }
  await afterItemSaved(b.id);
  revalidatePath(`/dashboard/bookings/${b.id}`);
  revalidatePath(`/dashboard/work`);
  if (s(fd, "back") === "work") redirect("/dashboard/work?saved=1");
}

export async function uploadReport(fd: FormData) {
  const { labId } = await requireStaff([...can.work, "RECEPTION"]);
  const b = await ownBooking(labId, s(fd, "bookingId"));
  const name = await saveUpload(fd.get("file") as File, ["pdf", "jpg", "jpeg", "png"]);
  if (name) await db.booking.update({ where: { id: b.id }, data: { resultFile: name } });
  revalidatePath(`/dashboard/bookings/${b.id}`);
}

export async function releaseResults(fd: FormData) {
  const { labId } = await requireStaff(can.admin);
  const b = await ownBooking(labId, s(fd, "bookingId"));
  const allDone = b.items.every((i) => i.status === "DONE");
  if (!allDone && !b.resultFile) throw new Error("أكمل كل النتائج أو ارفع ملف التقرير أولاً");
  await db.booking.update({ where: { id: b.id }, data: { status: "READY", releasedAt: new Date() } });
  if (b.patient.userId)
    await notifyUsers(labId, [b.patient.userId], {
      kind: "result", title: "نتيجة تحاليلك جاهزة", body: `${b.lab.name} — حجز رقم ${b.number}. اضغط لعرض النتيجة.`,
      link: `/l/${b.lab.slug}/me/bookings/${b.id}`,
    });
  revalidatePath(`/dashboard/bookings/${b.id}`);
}

export async function addPayment(fd: FormData) {
  const { user, labId } = await requireStaff(can.collect);
  const b = await ownBooking(labId, s(fd, "bookingId"));
  const amount = Math.round(Number(s(fd, "amount")) || 0);
  const refund = s(fd, "kind") === "refund";
  if (amount <= 0) throw new Error("المبلغ غير صحيح");
  if (refund && !can.money.includes(user.role)) throw new Error("الاسترداد للمحاسب أو المدير فقط");
  const method = METHODS.includes(s(fd, "method") as PaymentMethod) ? (s(fd, "method") as PaymentMethod) : "CASH";
  await db.payment.create({ data: { labId, bookingId: b.id, amount: refund ? -amount : amount, method, receivedById: user.id, note: s(fd, "note") || null } });
  await syncPaid(b.id);
  revalidatePath(`/dashboard/bookings/${b.id}`);
}

export async function updateDiscount(fd: FormData) {
  const { labId } = await requireStaff(can.money.concat("RECEPTION"));
  const b = await ownBooking(labId, s(fd, "bookingId"));
  const discount = Math.min(Math.max(0, Math.round(Number(s(fd, "discount")) || 0)), b.subtotal);
  await db.booking.update({ where: { id: b.id }, data: { discount, total: b.subtotal - discount + b.homeFee } });
  revalidatePath(`/dashboard/bookings/${b.id}`);
}
