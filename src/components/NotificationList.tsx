import { Bell, CalendarCheck, FlaskConical, Boxes, ListChecks, ClipboardCheck } from "lucide-react";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { PageHeader, Empty } from "./ui";
import { markAllRead, openNotification } from "@/app/actions/lab";

const ICON: Record<string, typeof Bell> = { booking: CalendarCheck, result: FlaskConical, stock: Boxes, work: ListChecks, review: ClipboardCheck };

export async function NotificationList({ userId }: { userId: string }) {
  const items = await db.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = items.filter((n) => !n.readAt).length;
  return (
    <>
      <PageHeader title="الإشعارات" sub={unread ? `${unread} غير مقروء` : "لا جديد"}
        actions={unread > 0 && <form action={markAllRead}><button className="btn-outline">تعليم الكل كمقروء</button></form>} />
      <div className="panel">
        {items.length === 0 ? <Empty title="لا توجد إشعارات" text="هيوصلك إشعار مع كل حجز جديد، أو نتيجة جاهزة، أو صنف ناقص في المخزون." /> : (
          <ul className="divide-y divide-line/70">
            {items.map((n) => {
              const Icon = ICON[n.kind] || Bell;
              return (
                <li key={n.id}>
                  <form action={openNotification}>
                    <input type="hidden" name="id" value={n.id} />
                    <button className={`w-full text-start flex gap-3 px-5 py-3.5 hover:bg-sunken/50 ${n.readAt ? "" : "bg-brand-soft/40"}`}>
                      <span className={`h-9 w-9 shrink-0 rounded-full grid place-items-center ${n.readAt ? "bg-sunken text-muted" : "bg-brand text-white"}`}><Icon size={17} /></span>
                      <span className="flex-1 min-w-0">
                        <span className={`block text-sm ${n.readAt ? "" : "font-semibold"}`}>{n.title}</span>
                        <span className="block text-sm text-muted">{n.body}</span>
                        <span className="block text-xs text-muted mt-0.5">{fmtDateTime(n.createdAt)}</span>
                      </span>
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
