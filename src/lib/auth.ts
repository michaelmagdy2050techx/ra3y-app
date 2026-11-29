import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { db } from "./db";

const COOKIE = "ra3y_session";
const DAYS = 30;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export const checkPassword = (p: string, h: string) => bcrypt.compare(p, h);

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.session.create({ data: { id: sha(token), userId, expiresAt } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "1",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: sha(token) } });
  jar.delete(COOKIE);
}

export async function getUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { id: sha(token) },
    include: { user: { include: { lab: true, patient: true } } },
  });
  if (!s || s.expiresAt < new Date() || !s.user.active) return null;
  return s.user;
}
export type SessionUser = NonNullable<Awaited<ReturnType<typeof getUser>>>;

export const STAFF: Role[] = ["LAB_ADMIN", "RECEPTION", "TECHNICIAN", "ACCOUNTANT"];

/** For lab staff pages & actions. Returns the user and their labId; redirects otherwise. */
export async function requireStaff(roles: Role[] = STAFF) {
  const user = await getUser();
  if (!user || !user.labId || !user.lab) redirect("/login");
  if (user.role === "PATIENT") redirect(`/l/${user.lab.slug}/me`);
  if (!roles.includes(user.role)) redirect("/dashboard?denied=1");
  if (user.lab.status === "SUSPENDED") redirect("/suspended");
  return { user, labId: user.labId, lab: user.lab };
}

export async function requireSuperAdmin() {
  const user = await getUser();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/login");
  return user;
}

export async function requirePatient(slug: string) {
  const user = await getUser();
  if (!user || user.role !== "PATIENT" || user.lab?.slug !== slug || !user.patient)
    redirect(`/l/${slug}/login`);
  return { user, patient: user.patient, lab: user.lab! };
}

export const can = {
  bookings: ["LAB_ADMIN", "RECEPTION"] as Role[],
  work: ["LAB_ADMIN", "TECHNICIAN"] as Role[],
  money: ["LAB_ADMIN", "ACCOUNTANT"] as Role[],
  collect: ["LAB_ADMIN", "RECEPTION", "ACCOUNTANT"] as Role[],
  patients: ["LAB_ADMIN", "RECEPTION", "ACCOUNTANT"] as Role[],
  inventory: ["LAB_ADMIN", "ACCOUNTANT", "TECHNICIAN", "RECEPTION"] as Role[],
  inventoryManage: ["LAB_ADMIN", "ACCOUNTANT"] as Role[],
  admin: ["LAB_ADMIN"] as Role[],
};
