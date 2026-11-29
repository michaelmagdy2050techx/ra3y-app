import "server-only";
import type { Role } from "@prisma/client";
import { db } from "./db";
import { pushToUsers } from "./push";

type Msg = { kind: string; title: string; body: string; link?: string };

/** In-app notification + web push to specific users. */
export async function notifyUsers(labId: string | null, userIds: string[], msg: Msg) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (!ids.length) return;
  await db.notification.createMany({ data: ids.map((userId) => ({ labId, userId, ...msg })) });
  pushToUsers(ids, msg).catch(() => {});
}

/** Notify every active staff member of a lab holding one of the roles. */
export async function notifyRoles(labId: string, roles: Role[], msg: Msg, exceptUserId?: string) {
  const users = await db.user.findMany({
    where: { labId, role: { in: roles }, active: true, NOT: exceptUserId ? { id: exceptUserId } : undefined },
    select: { id: true },
  });
  await notifyUsers(labId, users.map((u) => u.id), msg);
}

/** Raise a low-stock alert when an item is at or below its minimum. */
export async function checkStock(itemId: string) {
  const item = await db.inventoryItem.findUnique({ where: { id: itemId } });
  if (!item || item.quantity > item.minQuantity) return;
  await notifyRoles(item.labId, ["LAB_ADMIN", "ACCOUNTANT"], {
    kind: "stock",
    title: item.quantity <= 0 ? `نفد من المخزون: ${item.name}` : `مخزون منخفض: ${item.name}`,
    body: `المتبقي ${item.quantity} ${item.unit} — الحد الأدنى ${item.minQuantity}`,
    link: "/dashboard/inventory?filter=low",
  });
}
