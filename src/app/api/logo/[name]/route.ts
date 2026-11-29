import { readUpload } from "@/lib/storage";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const ext = name.split(".").pop() || "";
  if (!TYPES[ext]) return new Response("Not found", { status: 404 });
  const buf = await readUpload(name);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), { headers: { "content-type": TYPES[ext], "cache-control": "public, max-age=86400" } });
}
