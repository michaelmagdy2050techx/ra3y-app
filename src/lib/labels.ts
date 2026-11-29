import type { BookingStatus, Role, SampleType, PaymentMethod, Flag, LabStatus, Plan } from "@prisma/client";

type Cap = "lavender" | "gold" | "red" | "blue" | "green" | "grey";

export const STATUS: Record<BookingStatus, { label: string; cap: Cap }> = {
  PENDING: { label: "بانتظار التأكيد", cap: "gold" },
  CONFIRMED: { label: "مؤكد", cap: "blue" },
  SAMPLE_COLLECTED: { label: "تم سحب العينة", cap: "lavender" },
  IN_PROGRESS: { label: "قيد التحليل", cap: "lavender" },
  READY: { label: "النتيجة جاهزة", cap: "green" },
  DELIVERED: { label: "تم التسليم", cap: "grey" },
  CANCELLED: { label: "ملغي", cap: "red" },
};
export const STATUS_FLOW: BookingStatus[] = ["PENDING", "CONFIRMED", "SAMPLE_COLLECTED", "IN_PROGRESS", "READY", "DELIVERED"];

export const SAMPLE: Record<SampleType, { label: string; cap: Cap }> = {
  EDTA: { label: "دم — أنبوبة EDTA", cap: "lavender" },
  SERUM: { label: "دم — سيرم", cap: "gold" },
  CITRATE: { label: "دم — سترات", cap: "blue" },
  HEPARIN: { label: "دم — هيبارين", cap: "green" },
  FLUORIDE: { label: "دم — فلورايد", cap: "grey" },
  URINE: { label: "بول", cap: "gold" },
  STOOL: { label: "براز", cap: "grey" },
  SWAB: { label: "مسحة", cap: "red" },
  OTHER: { label: "أخرى", cap: "grey" },
};

export const ROLE: Record<Role, string> = {
  SUPER_ADMIN: "مالك المنصة",
  LAB_ADMIN: "مدير المعمل",
  RECEPTION: "استقبال",
  TECHNICIAN: "فني معمل",
  ACCOUNTANT: "محاسب",
  PATIENT: "مريض",
};

export const METHOD: Record<PaymentMethod, string> = {
  CASH: "نقدي",
  CARD: "بطاقة",
  WALLET: "محفظة إلكترونية",
  INSTAPAY: "إنستاباي",
};

export const FLAG: Record<Flag, { label: string; cap: Cap }> = {
  NORMAL: { label: "طبيعي", cap: "green" },
  LOW: { label: "منخفض", cap: "blue" },
  HIGH: { label: "مرتفع", cap: "red" },
};

export const LAB_STATUS: Record<LabStatus, { label: string; cap: Cap }> = {
  TRIAL: { label: "تجريبي", cap: "gold" },
  ACTIVE: { label: "مفعّل", cap: "green" },
  SUSPENDED: { label: "موقوف", cap: "red" },
};
export const PLAN: Record<Plan, string> = { BASIC: "أساسي", PRO: "احترافي", ENTERPRISE: "مؤسسات" };

export const EXPENSE_CATEGORIES = ["كواشف ومستلزمات", "رواتب", "إيجار", "كهرباء ومياه", "صيانة أجهزة", "تسويق", "أخرى"];
export const INVENTORY_CATEGORIES = ["كواشف", "أنابيب ومستلزمات سحب", "مستهلكات", "مطهرات", "أخرى"];

export function refRange(t: { refLow: number | null; refHigh: number | null; refText: string | null }) {
  if (t.refLow !== null && t.refHigh !== null) return `${t.refLow} – ${t.refHigh}`;
  if (t.refHigh !== null) return `< ${t.refHigh}`;
  if (t.refLow !== null) return `> ${t.refLow}`;
  return t.refText ?? "—";
}
