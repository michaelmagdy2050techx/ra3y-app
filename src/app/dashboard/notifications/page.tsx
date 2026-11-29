import { requireStaff } from "@/lib/auth";
import { NotificationList } from "@/components/NotificationList";

export const metadata = { title: "الإشعارات" };

export default async function Notifications() {
  const { user } = await requireStaff();
  return <NotificationList userId={user.id} />;
}
