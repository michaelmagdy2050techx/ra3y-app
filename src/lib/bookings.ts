import "server-only";
import { randomBytes } from "node:crypto";
import type { BookingSource, Flag, Lab, VisitType } from "@prisma/client";
import { db } from "./db";
import { cairoToUtc, dayRange, fmtDateTime } from "./format";
import { notifyRoles, notifyUsers } from "./notify";

export function computeFlag(value: number | null | undefined, low?: number | null, high?: number | null): Flag | null {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  if (low !== null && low !== undefined && value < low) return "LOW";
  if (high !== null && high !== undefined && value > high) return "HIGH";
  return "NORMAL";
}

/** All slots of a Cairo day with remaining capacity. */
export async function daySlots(lab: Lab, ymd: string) {
  const { start, end } = dayRange(ymd);
  const taken = await db.booking.groupBy({
    by: ["scheduledAt"],
    where: { labId: lab.id, scheduledAt: { gte: start, lt: end }, status: { not: "CANCELLED" } },
    _count: true,
  });
  const used = new Map(taken.map((t) => [t.scheduledAt.getTime(), t._count]));
  const slots: { at: Date; label: string; left: number }[] = [];
  const nowMs = Date.now();
  for (let m = lab.workStart * 60; m < lab.workEnd * 60; m += lab.slotMinutes) {
    const at = cairoToUtc(ymd, Math.floor(m / 60), m % 60);
    if (at.getTime() < nowMs) continue;
    const left = lab.slotCapacity - (used.get(at.getTime()) || 0);
    const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0");
    const label = `${((h + 11) % 12) + 1}:${mm} ${h < 12 ? "ص" : "م"}`;
    slots.push({ at, label, left });
  }
  return slots;
}

export async function createBooking(input: {
  labId: string;
  patientId: string;
  testIds: string[];
  scheduledAt: Date;
  visitType: VisitType;
  address?: string | null;
  source: BookingSource;
  discount?: number;
  notes?: string | null;
  actorId?: string;
}) {
  const lab = await db.lab.findUniqueOrThrow({ where: { id: input.labId } });
  const tests = await db.test.findMany({ where: { labId: lab.id, id: { in: input.testIds }, active: true } });
  if (!tests.length) throw new Error("اختر تحليلاً واحداً على الأقل");
  if (input.visitType === "HOME_VISIT" && !lab.homeVisits) throw new Error("المعمل لا يقدم زيارات منزلية");
  const subtotal = tests.reduce((s, t) => s + t.price, 0);
  const homeFee = input.visitType === "HOME_VISIT" ? lab.homeVisitFee : 0;
  const discount = Math.min(Math.max(0, Math.round(input.discount || 0)), subtotal);
  const confirmed = input.source === "WALK_IN" || lab.autoConfirm;

  const booking = await db.$transaction(async (tx) => {
    const { bookingSeq } = await tx.lab.update({ where: { id: lab.id }, data: { bookingSeq: { increment: 1 } } });
    return tx.booking.create({
      data: {
        labId: lab.id,
        number: bookingSeq,
        patientId: input.patientId,
        scheduledAt: input.scheduledAt,
        visitType: input.visitType,
        address: input.address || null,
        source: input.source,
        notes: input.notes || null,
        status: confirmed ? "CONFIRMED" : "PENDING",
        confirmedAt: confirmed ? new Date() : null,
        subtotal,
        discount,
        homeFee,
        total: subtotal - discount + homeFee,
        shareToken: randomBytes(18).toString("base64url"),
        items: { create: tests.map((t) => ({ testId: t.id, price: t.price })) },
      },
      include: { patient: true },
    });
  });

  if (input.source === "ONLINE") {
    await notifyRoles(lab.id, ["LAB_ADMIN", "RECEPTION"], {
      kind: "booking",
      title: `حجز أونلاين جديد #${booking.number}`,
      body: `${booking.patient.name} — ${fmtDateTime(booking.scheduledAt)}${booking.visitType === "HOME_VISIT" ? " (زيارة منزلية)" : ""}`,
      link: `/dashboard/bookings/${booking.id}`,
    });
  }
  if (booking.patient.userId) {
    await notifyUsers(lab.id, [booking.patient.userId], {
      kind: "booking",
      title: confirmed ? "تم تأكيد حجزك" : "تم استلام طلب الحجز",
      body: confirmed
        ? `موعدك ${fmtDateTime(booking.scheduledAt)} — رقم الحجز ${booking.number}`
        : `سيتم تأكيد الحجز من المعمل قريباً — رقم الحجز ${booking.number}`,
      link: `/l/${lab.slug}/me/bookings/${booking.id}`,
    });
  }
  return booking;
}

/** Recompute paid from payments. */
export async function syncPaid(bookingId: string) {
  const agg = await db.payment.aggregate({ where: { bookingId }, _sum: { amount: true } });
  await db.booking.update({ where: { id: bookingId }, data: { paid: agg._sum.amount || 0 } });
}

/** After a technician saves a result: move booking forward and alert the lab admin when everything is done. */
export async function afterItemSaved(bookingId: string) {
  const b = await db.booking.findUniqueOrThrow({ where: { id: bookingId }, include: { items: true, patient: true } });
  const allDone = b.items.every((i) => i.status === "DONE");
  if (["CONFIRMED", "SAMPLE_COLLECTED"].includes(b.status)) {
    await db.booking.update({ where: { id: b.id }, data: { status: "IN_PROGRESS" } });
  }
  if (allDone && !b.releasedAt) {
    await notifyRoles(b.labId, ["LAB_ADMIN"], {
      kind: "review",
      title: `نتائج حجز #${b.number} جاهزة للاعتماد`,
      body: `${b.patient.name} — راجع النتائج واعتمدها لإرسالها للمريض`,
      link: `/dashboard/bookings/${b.id}`,
    });
  }
}
