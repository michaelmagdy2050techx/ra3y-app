import { db } from "@/lib/db";
import { daySlots } from "@/lib/bookings";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const slug = u.searchParams.get("lab") || "";
  const date = u.searchParams.get("date") || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return new Response("Bad date", { status: 400 });
  const lab = await db.lab.findUnique({ where: { slug } });
  if (!lab || lab.status === "SUSPENDED") return new Response("Not found", { status: 404 });
  const slots = await daySlots(lab, date);
  return Response.json(slots.map((s) => ({ at: s.at.toISOString(), label: s.label, left: s.left })));
}
