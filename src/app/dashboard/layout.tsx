import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLE } from "@/lib/labels";
import { Shell, type NavItem } from "@/components/Shell";
import { logout } from "../actions/auth";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, labId, lab } = await requireStaff();
  const r = user.role;
  const [unread, pending, myWork, low] = await Promise.all([
    db.notification.count({ where: { userId: user.id, readAt: null } }),
    can.bookings.includes(r) ? db.booking.count({ where: { labId, status: "PENDING" } }) : 0,
    can.work.includes(r)
      ? db.bookingTest.count({ where: { status: { not: "DONE" }, booking: { labId, status: { in: ["SAMPLE_COLLECTED", "IN_PROGRESS"] } }, ...(r === "TECHNICIAN" ? { OR: [{ technicianId: user.id }, { technicianId: null }] } : {}) } })
      : 0,
    can.inventory.includes(r)
      ? db.$queryRaw<{ c: bigint }[]>`SELECT count(*)::bigint c FROM "InventoryItem" WHERE "labId"=${labId} AND quantity <= "minQuantity"`.then((x) => Number(x[0]?.c || 0))
      : 0,
  ]);

  const nav: NavItem[] = [{ href: "/dashboard", label: "الرئيسية", icon: "LayoutDashboard" }];
  if (can.bookings.includes(r) || r === "ACCOUNTANT") nav.push({ href: "/dashboard/bookings", label: "الحجوزات", icon: "CalendarCheck", badge: pending });
  if (can.work.includes(r)) nav.push({ href: "/dashboard/work", label: r === "TECHNICIAN" ? "شغلي" : "شغل المعمل", icon: "ListChecks", badge: myWork });
  if (can.patients.includes(r)) nav.push({ href: "/dashboard/patients", label: "المرضى", icon: "Users" });
  if (can.money.includes(r)) nav.push({ href: "/dashboard/accounting", label: "الحسابات", icon: "Wallet" });
  if (can.inventory.includes(r)) nav.push({ href: "/dashboard/inventory", label: "المخزون والنواقص", icon: "Boxes", badge: low });
  if (can.admin.includes(r)) {
    nav.push({ href: "/dashboard/tests", label: "التحاليل والأسعار", icon: "FlaskConical" });
    nav.push({ href: "/dashboard/staff", label: "فريق العمل", icon: "UserCog" });
    nav.push({ href: "/dashboard/settings", label: "إعدادات المعمل", icon: "Settings" });
  }

  return (
    <Shell nav={nav} title={lab.name} userName={user.name} roleLabel={ROLE[r]} unread={unread} notifHref="/dashboard/notifications" logout={logout}>
      {children}
    </Shell>
  );
}
