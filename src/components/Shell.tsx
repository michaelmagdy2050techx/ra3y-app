"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard, CalendarCheck, FlaskConical, Users, Wallet, Boxes, ListChecks, UserCog, Settings, Bell, Menu, X, LogOut, Building2, CreditCard,
} from "lucide-react";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { PushToggle } from "./PushToggle";

const ICONS = { LayoutDashboard, CalendarCheck, FlaskConical, Users, Wallet, Boxes, ListChecks, UserCog, Settings, Building2, CreditCard };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number };

export function Shell({ nav, title, userName, roleLabel, unread, notifHref, logout, children }: {
  nav: NavItem[]; title: string; userName: string; roleLabel: string; unread: number; notifHref: string;
  logout: () => Promise<void>; children: ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === nav[0]?.href ? path === href : path.startsWith(href));

  const sidebar = (
    <nav className="flex flex-col gap-0.5 p-3" aria-label="القائمة الرئيسية">
      {nav.map((n) => {
        const Icon = ICONS[n.icon];
        const active = isActive(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 h-10 text-sm ${
              active ? "bg-brand-soft text-brand font-semibold" : "text-muted hover:bg-sunken hover:text-ink"
            }`}
          >
            <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
            <span className="flex-1">{n.label}</span>
            {!!n.badge && <span className="min-w-5 h-5 px-1.5 rounded-full bg-cap-gold/20 text-[11px] font-bold grid place-items-center text-ink">{n.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="no-print hidden lg:flex flex-col border-e border-line bg-surface sticky top-0 h-screen">
        <div className="h-16 flex items-center px-5 border-b border-line"><Logo size={30} /></div>
        <div className="px-5 pt-4 pb-1">
          <div className="text-[11px] text-muted">المعمل</div>
          <div className="text-sm font-semibold leading-snug">{title}</div>
        </div>
        <div className="flex-1 overflow-y-auto">{sidebar}</div>
        <div className="border-t border-line p-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-brand-soft text-brand grid place-items-center font-bold text-sm">{userName.trim()[0]}</div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">{userName}</div>
            <div className="text-xs text-muted">{roleLabel}</div>
          </div>
          <form action={logout}><button className="btn-ghost h-9 w-9 px-0" aria-label="تسجيل الخروج"><LogOut size={17} /></button></form>
        </div>
      </aside>

      {open && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-72 bg-surface shadow-xl flex flex-col">
            <div className="h-14 flex items-center justify-between px-4 border-b border-line">
              <Logo size={28} />
              <button className="btn-ghost h-9 w-9 px-0" onClick={() => setOpen(false)} aria-label="إغلاق القائمة"><X size={18} /></button>
            </div>
            <div className="px-4 pt-3 text-sm font-semibold">{title}</div>
            <div className="flex-1 overflow-y-auto">{sidebar}</div>
            <form action={logout} className="p-3 border-t border-line">
              <button className="btn-ghost w-full justify-start"><LogOut size={17} /> تسجيل الخروج ({userName})</button>
            </form>
          </aside>
        </div>
      )}

      <div className="min-w-0">
        <header className="h-14 lg:h-16 sticky top-0 z-30 bg-paper/90 backdrop-blur border-b border-line flex items-center gap-2 px-4 lg:px-8 no-print">
          <button className="lg:hidden btn-ghost h-9 w-9 px-0" onClick={() => setOpen(true)} aria-label="فتح القائمة"><Menu size={20} /></button>
          <div className="lg:hidden"><Logo size={26} withName={false} /></div>
          <div className="flex-1" />
          <PushToggle />
          <ThemeToggle />
          <Link href={notifHref} className="btn-ghost h-9 w-9 px-0 relative" aria-label={`الإشعارات${unread ? ` (${unread} جديد)` : ""}`}>
            <Bell size={18} />
            {unread > 0 && (
              <span className="absolute top-1 end-1 min-w-4 h-4 px-1 rounded-full bg-cap-red text-white text-[10px] font-bold grid place-items-center">
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </Link>
        </header>
        <main className="px-4 lg:px-8 py-6 max-w-[1400px]">{children}</main>
      </div>
    </div>
  );
}
