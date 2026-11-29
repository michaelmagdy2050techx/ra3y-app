import "server-only";
import { db } from "./db";
import { cairoYmd, dayRange } from "./format";

/** Revenue (payments) and booking counts per Cairo day for the last n days. */
export async function dailySeries(labId: string, days: number) {
  const today = cairoYmd();
  const { end } = dayRange(today);
  const start = new Date(end.getTime() - days * 864e5);
  const [pay, book] = await Promise.all([
    db.$queryRaw<{ d: string; s: bigint }[]>`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD') d, sum(amount)::bigint s
      FROM "Payment" WHERE "labId"=${labId} AND "createdAt" >= ${start} AND "createdAt" < ${end} GROUP BY 1`,
    db.$queryRaw<{ d: string; c: bigint }[]>`
      SELECT to_char(("scheduledAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD') d, count(*)::bigint c
      FROM "Booking" WHERE "labId"=${labId} AND status <> 'CANCELLED' AND "scheduledAt" >= ${start} AND "scheduledAt" < ${end} GROUP BY 1`,
  ]);
  const pm = new Map(pay.map((r) => [r.d, Number(r.s)]));
  const bm = new Map(book.map((r) => [r.d, Number(r.c)]));
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const ymd = cairoYmd(new Date(end.getTime() - (i + 0.5) * 864e5));
    out.push({ ymd, label: `${Number(ymd.slice(8))}/${Number(ymd.slice(5, 7))}`, revenue: pm.get(ymd) || 0, count: bm.get(ymd) || 0 });
  }
  return out;
}
