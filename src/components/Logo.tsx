/** Ra3y mark: a specimen tube whose cap is the brand colour, inside a speech-bubble-like rounded square (care + lab). */
export function Logo({ size = 32, withName = true }: { size?: number; withName?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
        <rect width="40" height="40" rx="11" fill="rgb(var(--brand))" />
        <rect x="15" y="7" width="10" height="5" rx="1.5" fill="#fff" />
        <path d="M16 13h8v15a4 4 0 0 1-8 0V13Z" fill="none" stroke="#fff" strokeWidth="2.2" />
        <path d="M17.6 21h4.8v7a2.4 2.4 0 0 1-4.8 0v-7Z" fill="#fff" />
      </svg>
      {withName && <span className="text-lg font-bold tracking-tight">راعي</span>}
    </span>
  );
}
