import { requireSuperAdmin } from "@/lib/auth";
import { Shell } from "@/components/Shell";
import { logout } from "../actions/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSuperAdmin();
  return (
    <Shell
      nav={[
        { href: "/admin", label: "نظرة عامة", icon: "LayoutDashboard" },
        { href: "/admin/labs", label: "المعامل", icon: "Building2" },
        { href: "/admin/labs/new", label: "إضافة معمل", icon: "CreditCard" },
      ]}
      title="إدارة منصة راعي" userName={user.name} roleLabel="مالك المنصة" unread={0} notifHref="/admin" logout={logout}>
      {children}
    </Shell>
  );
}
