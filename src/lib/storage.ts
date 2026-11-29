import "server-only";
import path from "node:path";
import fs from "node:fs/promises";
import { randomBytes } from "node:crypto";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./uploads");

export async function saveUpload(file: File, allowed: string[]) {
  if (!file || file.size === 0) return null;
  if (file.size > 10 * 1024 * 1024) throw new Error("الملف أكبر من 10 ميجا");
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!allowed.includes(ext)) throw new Error(`نوع الملف غير مسموح (${allowed.join("، ")})`);
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${randomBytes(16).toString("hex")}.${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return name;
}

export async function readUpload(name: string) {
  if (!/^[a-f0-9]{32}\.[a-z0-9]+$/.test(name)) return null;
  try {
    return await fs.readFile(path.join(UPLOAD_DIR, name));
  } catch {
    return null;
  }
}

export const appUrl = () =>
  (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/+$/, "");
