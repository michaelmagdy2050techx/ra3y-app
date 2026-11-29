import Link from "next/link";
import type { ReactNode } from "react";

type Cap = "lavender" | "gold" | "red" | "blue" | "green" | "grey";

export function Tube({ cap, children }: { cap: Cap; children: ReactNode }) {
  return (
    <span className="tube" style={{ ["--cap" as string]: `rgb(var(--cap-${cap}))` }}>
      {children}
    </span>
  );
}

export function CapDot({ cap, title }: { cap: Cap; title?: string }) {
  return (
    <span
      title={title}
      className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
      style={{ background: `rgb(var(--cap-${cap}))` }}
    />
  );
}

export function Specimen({ n }: { n: number }) {
  return (
    <span className="specimen" aria-label={`رقم الحجز ${n}`}>
      <span className="bars" aria-hidden />
      <span className="text-xs font-semibold">#{n}</span>
    </span>
  );
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div>
        <h1 className="text-[22px] font-bold leading-tight">{title}</h1>
        {sub && <p className="text-sm text-muted mt-1">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, actions, children, className = "", pad = true }: {
  title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; pad?: boolean;
}) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <div className="panel-head">
          <h2 className="panel-title">{title}</h2>
          {actions}
        </div>
      )}
      <div className={pad ? "p-5" : ""}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: Cap }) {
  return (
    <div className="panel p-4 relative overflow-hidden">
      {tone && <span className="absolute inset-y-0 start-0 w-1" style={{ background: `rgb(var(--cap-${tone}))` }} />}
      <div className="text-xs text-muted">{label}</div>
      <div className="text-2xl font-bold mt-1 tabular-nums">{value}</div>
      {note && <div className="text-xs text-muted mt-1">{note}</div>}
    </div>
  );
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="text-center py-12 px-4">
      <div className="mx-auto mb-3 h-10 w-3 rounded-b-full border-2 border-line border-t-0 relative">
        <span className="absolute -top-1.5 -inset-x-1 h-2 rounded-sm bg-line" />
      </div>
      <p className="font-semibold">{title}</p>
      {text && <p className="text-sm text-muted mt-1 max-w-sm mx-auto">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="hint block">{hint}</span>}
    </label>
  );
}

export function Tabs({ items, active }: { items: { href: string; label: string; key: string }[]; active: string }) {
  return (
    <nav className="flex gap-1 border-b border-line mb-5 overflow-x-auto">
      {items.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={`px-3.5 py-2 text-sm whitespace-nowrap border-b-2 -mb-px ${
            t.key === active ? "border-brand text-brand font-semibold" : "border-transparent text-muted hover:text-ink"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function Notice({ tone = "green", children }: { tone?: Cap; children: ReactNode }) {
  return (
    <div
      role="status"
      className="rounded-lg px-4 py-3 text-sm mb-4 border"
      style={{ background: `rgb(var(--cap-${tone}) / .08)`, borderColor: `rgb(var(--cap-${tone}) / .3)` }}
    >
      {children}
    </div>
  );
}
