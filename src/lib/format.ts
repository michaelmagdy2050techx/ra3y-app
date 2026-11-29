export const TZ = "Africa/Cairo";

export const egp = (n: number) =>
  new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 0 }).format(n) + " ج.م";
export const num = (n: number) => new Intl.NumberFormat("ar-EG").format(n);

export const fmtDate = (d: Date | string) =>
  new Intl.DateTimeFormat("ar-EG", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(new Date(d));
export const fmtTime = (d: Date | string) =>
  new Intl.DateTimeFormat("ar-EG", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(d));
export const fmtDateTime = (d: Date | string) => `${fmtDate(d)} — ${fmtTime(d)}`;
export const fmtDay = (d: Date | string) =>
  new Intl.DateTimeFormat("ar-EG", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(new Date(d));

/** Minutes Cairo is ahead of UTC at a given instant (handles DST). */
export function cairoOffset(at: Date) {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(at);
  const g = (t: string) => Number(p.find((x) => x.type === t)!.value);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"));
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** "YYYY-MM-DD" of an instant in Cairo time. */
export function cairoYmd(at: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(at);
}

/** UTC instant for a Cairo wall-clock time. */
export function cairoToUtc(ymd: string, hour = 0, minute = 0) {
  const [y, m, d] = ymd.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, hour, minute));
  return new Date(guess.getTime() - cairoOffset(guess) * 60000);
}

export function dayRange(ymd: string) {
  const start = cairoToUtc(ymd);
  const [y, m, d] = ymd.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  return { start, end: cairoToUtc(next) };
}

export function monthRange(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const nextYm = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return { start: cairoToUtc(`${ym}-01`), end: cairoToUtc(`${nextYm}-01`) };
}

export const ageFrom = (d?: Date | null) =>
  d ? Math.floor((Date.now() - new Date(d).getTime()) / (365.25 * 864e5)) : null;

/** Normalise Egyptian mobile numbers to 01XXXXXXXXX. */
export function normPhone(raw: string) {
  let p = (raw || "").replace(/[^\d+]/g, "").replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));
  if (p.startsWith("+20")) p = "0" + p.slice(3);
  else if (p.startsWith("0020")) p = "0" + p.slice(4);
  else if (p.startsWith("20") && p.length === 12) p = "0" + p.slice(2);
  return p;
}
export const validPhone = (p: string) => /^01[0125]\d{8}$/.test(p);

/** wa.me link for an Egyptian number with a prefilled message. */
export function waLink(phone: string, text: string) {
  const p = normPhone(phone);
  const intl = p.startsWith("0") ? "20" + p.slice(1) : p.replace(/^\+/, "");
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

/** First meaningful letter of a lab name, e.g. "معمل الشفاء" -> "ش". */
export const labInitial = (name: string) => {
  const w = name.split(/\s+/).find((x) => x && x !== "معمل" && x !== "معامل") || name;
  return (w.startsWith("ال") && w.length > 2 ? w.slice(2) : w)[0];
};
