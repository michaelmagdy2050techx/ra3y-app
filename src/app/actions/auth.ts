"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { checkPassword, createSession, destroySession, hashPassword, getUser } from "@/lib/auth";
import { normPhone, validPhone } from "@/lib/format";

export type FormState = { error?: string; ok?: string; choices?: { id: string; lab: string }[] } | undefined;

export async function staffLogin(_: FormState, fd: FormData): Promise<FormState> {
  const phone = normPhone(String(fd.get("phone") || ""));
  const password = String(fd.get("password") || "");
  const pick = String(fd.get("userId") || "");
  const users = await db.user.findMany({
    where: { phone, role: { not: "PATIENT" }, active: true },
    include: { lab: true },
  });
  const matches = [];
  for (const u of users) if (await checkPassword(password, u.passwordHash)) matches.push(u);
  if (!matches.length) return { error: "رقم الموبايل أو كلمة المرور غير صحيحة" };
  let user = matches[0];
  if (matches.length > 1) {
    const chosen = matches.find((m) => m.id === pick);
    if (!chosen) return { choices: matches.map((m) => ({ id: m.id, lab: m.lab?.name || "إدارة المنصة" })) };
    user = chosen;
  }
  await createSession(user.id);
  redirect(user.role === "SUPER_ADMIN" ? "/admin" : "/dashboard");
}

export async function logout() {
  const u = await getUser();
  const slug = u?.role === "PATIENT" ? u.lab?.slug : null;
  await destroySession();
  redirect(slug ? `/l/${slug}` : "/login");
}

export async function patientLogin(_: FormState, fd: FormData): Promise<FormState> {
  const slug = String(fd.get("slug"));
  const phone = normPhone(String(fd.get("phone") || ""));
  const password = String(fd.get("password") || "");
  const lab = await db.lab.findUnique({ where: { slug } });
  if (!lab) return { error: "المعمل غير موجود" };
  const user = await db.user.findUnique({ where: { labId_phone: { labId: lab.id, phone } } });
  if (!user || user.role !== "PATIENT" || !(await checkPassword(password, user.passwordHash)))
    return { error: "رقم الموبايل أو كلمة المرور غير صحيحة" };
  await createSession(user.id);
  redirect(String(fd.get("next") || `/l/${slug}/me`));
}

/** Patient sign-up from the lab's page. */
export async function patientRegister(_: FormState, fd: FormData): Promise<FormState> {
  const slug = String(fd.get("slug"));
  const name = String(fd.get("name") || "").trim();
  const phone = normPhone(String(fd.get("phone") || ""));
  const password = String(fd.get("password") || "");
  const gender = String(fd.get("gender") || "") || null;
  const birth = String(fd.get("birthDate") || "");
  const lab = await db.lab.findUnique({ where: { slug } });
  if (!lab || lab.status === "SUSPENDED") return { error: "المعمل غير متاح حالياً" };
  if (name.length < 3) return { error: "اكتب الاسم بالكامل" };
  if (!validPhone(phone)) return { error: "رقم الموبايل غير صحيح — مثال: 01012345678" };
  if (password.length < 6) return { error: "كلمة المرور 6 أحرف على الأقل" };
  const exists = await db.user.findUnique({ where: { labId_phone: { labId: lab.id, phone } } });
  if (exists) return { error: "هذا الرقم مسجل بالفعل — سجّل الدخول" };
  // Without SMS verification we can't prove phone ownership, so an existing patient file (with results)
  // is only linked to an account by the lab's reception.
  const file = await db.patient.findUnique({ where: { labId_phone: { labId: lab.id, phone } } });
  if (file) return { error: "الرقم ده له ملف في المعمل بالفعل — اطلب من الاستقبال تفعيل حسابك على التطبيق" };

  const passwordHash = await hashPassword(password);
  const user = await db.$transaction(async (tx) => {
    const u = await tx.user.create({ data: { labId: lab.id, role: "PATIENT", name, phone, passwordHash } });
    await tx.patient.create({ data: { labId: lab.id, userId: u.id, name, phone, gender, birthDate: birth ? new Date(birth) : null } });
    return u;
  });
  await createSession(user.id);
  redirect(String(fd.get("next") || `/l/${slug}/me`));
}
