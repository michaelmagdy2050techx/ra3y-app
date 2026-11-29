import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { readUpload } from "@/lib/storage";

const TYPES: Record<string, string> = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };

/** Serves an uploaded report: to anyone holding the share token once released, or to the lab's staff anytime. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const b = await db.booking.findUnique({ where: { shareToken: token } });
  if (!b?.resultFile) return new Response("Not found", { status: 404 });
  if (!b.releasedAt) {
    const u = await getUser();
    if (!u || u.labId !== b.labId || u.role === "PATIENT") return new Response("Not available yet", { status: 403 });
  }
  const buf = await readUpload(b.resultFile);
  if (!buf) return new Response("Not found", { status: 404 });
  const ext = b.resultFile.split(".").pop()!;
  return new Response(new Uint8Array(buf), {
    headers: { "content-type": TYPES[ext] || "application/octet-stream", "content-disposition": `inline; filename="result-${b.number}.${ext}"`, "cache-control": "private, no-store" },
  });
}
