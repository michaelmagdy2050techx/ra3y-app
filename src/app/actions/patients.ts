"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff, can, hashPassword } from "@/lib/auth";
import { normPhone, validPhone } from "@/lib/format";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function updatePatient(fd: FormData) {
  const { labId } = await requireStaff(can.patients);
  const p = await db.patient.findFirst({ where: { id: s(fd, "id"), labId } });
  if (!p) throw new Error("غير موجود");
  const phone = normPhone(s(fd, "phone"));
  if (!validPhone(phone)) throw new Error("رقم الموبايل غير صحيح");
  const birth = s(fd, "birthDate");
  await db.patient.update({
    where: { id: p.id },
    data: { name: s(fd, "name") || p.name, phone, gender: s(fd, "gender") || null, birthDate: birth ? new Date(birth) : null, notes: s(fd, "notes") || null },
  });
  if (p.userId) await db.user.update({ where: { id: p.userId }, data: { phone, name: s(fd, "name") || p.name } });
  revalidatePath(`/dashboard/patients/${p.id}`);
}

/** Creates (or resets) the patient's portal login and returns a temporary password via redirect param. */
export async function setPatientPassword(fd: FormData) {
  const { labId } = await requireStaff(can.patients);
  const p = await db.patient.findFirst({ where: { id: s(fd, "id"), labId } });
  if (!p) throw new Error("غير موجود");
  const pass = s(fd, "password");
  if (pass.length < 6) throw new Error("كلمة المرور 6 أحرف على الأقل");
  const passwordHash = await hashPassword(pass);
  if (p.userId) {
    await db.user.update({ where: { id: p.userId }, data: { passwordHash } });
    await db.session.deleteMany({ where: { userId: p.userId } });
  } else {
    const existing = await db.user.findUnique({ where: { labId_phone: { labId, phone: p.phone } } });
    if (existing && existing.role !== "PATIENT") throw new Error("هذا الرقم مسجل لموظف بالمعمل");
    const u = existing
      ? await db.user.update({ where: { id: existing.id }, data: { passwordHash } })
      : await db.user.create({ data: { labId, role: "PATIENT", name: p.name, phone: p.phone, passwordHash } });
    await db.patient.update({ where: { id: p.id }, data: { userId: u.id } });
  }
  revalidatePath(`/dashboard/patients/${p.id}`);
}
