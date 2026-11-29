import { requirePatient } from "@/lib/auth";
import { NotificationList } from "@/components/NotificationList";

export const metadata = { title: "الإشعارات" };

export default async function PatientNotifications({ params }: { params: Promise<{ slug: string }> }) {
  const { user } = await requirePatient((await params).slug);
  return <main className="max-w-3xl mx-auto px-4 py-8"><NotificationList userId={user.id} /></main>;
}
