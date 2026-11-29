"use server";
import { revalidatePath } from "next/cache";
import type { StockReason } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff, can } from "@/lib/auth";
import { checkStock } from "@/lib/notify";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const int = (fd: FormData, k: string) => Math.round(Number(s(fd, k)) || 0);

export async function saveItem(fd: FormData) {
  const { labId } = await requireStaff(can.inventoryManage);
  const id = s(fd, "id");
  const exp = s(fd, "expiresAt");
  const data = {
    name: s(fd, "name"), category: s(fd, "category") || "أخرى", unit: s(fd, "unit") || "قطعة",
    minQuantity: Math.max(0, int(fd, "minQuantity")), unitCost: Math.max(0, int(fd, "unitCost")),
    supplier: s(fd, "supplier") || null, expiresAt: exp ? new Date(exp) : null,
  };
  if (!data.name) throw new Error("اكتب اسم الصنف");
  if (id) {
    const it = await db.inventoryItem.findFirst({ where: { id, labId } });
    if (!it) throw new Error("غير موجود");
    await db.inventoryItem.update({ where: { id }, data });
    await checkStock(id);
  } else {
    const it = await db.inventoryItem.create({ data: { ...data, labId, quantity: Math.max(0, int(fd, "quantity")) } });
    await checkStock(it.id);
  }
  revalidatePath("/dashboard/inventory");
}

export async function moveStock(fd: FormData) {
  const { user, labId } = await requireStaff(can.inventory);
  const reason = s(fd, "reason") as StockReason;
  if (!["IN", "OUT", "ADJUST"].includes(reason)) throw new Error("حركة غير صالحة");
  if (reason !== "OUT" && !can.inventoryManage.includes(user.role)) throw new Error("الإضافة والجرد للمدير والمحاسب فقط");
  const it = await db.inventoryItem.findFirst({ where: { id: s(fd, "id"), labId } });
  if (!it) throw new Error("غير موجود");
  const qty = Math.abs(int(fd, "qty"));
  const newQty = reason === "IN" ? it.quantity + qty : reason === "OUT" ? Math.max(0, it.quantity - qty) : qty;
  const change = newQty - it.quantity;
  if (change === 0) return;
  await db.$transaction([
    db.inventoryItem.update({ where: { id: it.id }, data: { quantity: newQty } }),
    db.stockMovement.create({ data: { itemId: it.id, change, reason, note: s(fd, "note") || null, userId: user.id } }),
  ]);
  await checkStock(it.id);
  revalidatePath("/dashboard/inventory");
}

export async function deleteItem(fd: FormData) {
  const { labId } = await requireStaff(can.inventoryManage);
  await db.inventoryItem.deleteMany({ where: { id: s(fd, "id"), labId } });
  revalidatePath("/dashboard/inventory");
}
