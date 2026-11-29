"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff, can } from "@/lib/auth";
import { cairoToUtc, cairoYmd } from "@/lib/format";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function addExpense(fd: FormData) {
  const { labId } = await requireStaff(can.money);
  const amount = Math.round(Number(s(fd, "amount")) || 0);
  if (amount <= 0) throw new Error("المبلغ غير صحيح");
  await db.expense.create({
    data: { labId, amount, category: s(fd, "category") || "أخرى", note: s(fd, "note") || null, date: cairoToUtc(s(fd, "date") || cairoYmd(), 12) },
  });
  revalidatePath("/dashboard/accounting");
}

export async function deleteExpense(fd: FormData) {
  const { labId } = await requireStaff(can.money);
  await db.expense.deleteMany({ where: { id: s(fd, "id"), labId } });
  revalidatePath("/dashboard/accounting");
}
