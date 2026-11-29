import Link from "next/link";
import { notFound } from "next/navigation";
import { Bell, CalendarPlus, ClipboardList, LogIn } from "lucide-react";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PushToggle } from "@/components/PushToggle";
import { Logo } from "@/components/Logo";
import { labInitial } from "@/lib/format";

export default async function LabPublicLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lab = await db.lab.findUnique({ where: { slug } });
  if (!lab) notFound();
  const user = await getUser();
  const patient = user?.role === "PATIENT" && user.labId === lab.id ? user : null;
  const unread = patient ? await db.notification.count({ where: { userId: patient.id, readAt: null } }) : 0;

  if (lab.status === "SUSPENDED")
    return <main className="min-h-screen grid place-items-center text-center px-4"><div><h1 className="text-xl font-bold">{lab.name}</h1><p className="text-muted mt-2">الحجز الأونلاين متوقف مؤقتاً. تواصل مع المعمل مباشرة.</p></div></main>;

  return (
    <div className="min-h-screen pb-16 sm:pb-0" style={{ ["--lab" as string]: lab.accentColor }}>
      <header className="sticky top-0 z-30 bg-surface/90 backdrop-blur border-b border-line no-print">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center gap-3">
          <Link href={`/l/${slug}`} className="flex items-center gap-2 min-w-0">
            {lab.logoUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={lab.logoUrl} alt="" className="h-8 w-8 rounded-lg object-contain" />
              : <span className="h-8 w-8 rounded-lg grid place-items-center text-white font-bold shrink-0" style={{ background: lab.accentColor }}>{labInitial(lab.name)}</span>}
            <span className="font-semibold truncate">{lab.name}</span>
          </Link>
          <div className="flex-1" />
          {patient && <PushToggle />}
          <ThemeToggle />
          {patient ? (
            <>
              <Link href={`/l/${slug}/me/notifications`} className="btn-ghost h-9 w-9 px-0 relative" aria-label="الإشعارات">
                <Bell size={18} />
                {unread > 0 && <span className="absolute top-1 end-1 min-w-4 h-4 px-1 rounded-full bg-cap-red text-white text-[10px] font-bold grid place-items-center">{unread}</span>}
              </Link>
              <Link href={`/l/${slug}/me`} className="hidden sm:inline-flex btn-outline btn-sm">حسابي</Link>
            </>
          ) : (
            <Link href={`/l/${slug}/login`} className="btn-outline btn-sm"><LogIn size={15} /> دخول</Link>
          )}
        </div>
      </header>
      {children}
      <footer className="border-t border-line mt-16 py-6 text-center text-xs text-muted no-print">
        <span className="inline-flex items-center gap-1.5">يعمل بنظام <Link href="/"><Logo size={16} /></Link></span>
      </footer>
      {patient && (
        <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-line grid grid-cols-3 no-print" aria-label="تنقل المريض">
          <Link href={`/l/${slug}/me`} className="flex flex-col items-center py-2 text-xs gap-0.5"><ClipboardList size={20} />حجوزاتي</Link>
          <Link href={`/l/${slug}/book`} className="flex flex-col items-center py-2 text-xs gap-0.5 text-brand font-semibold"><CalendarPlus size={20} />احجز</Link>
          <Link href={`/l/${slug}/me/notifications`} className="flex flex-col items-center py-2 text-xs gap-0.5"><Bell size={20} />الإشعارات</Link>
        </nav>
      )}
    </div>
  );
}
