"use client";
import type { ReactNode } from "react";

/** A submit button that asks for confirmation first. */
export function ConfirmButton({ message, children, className = "btn-danger btn-sm" }: { message: string; children: ReactNode; className?: string }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}
    >
      {children}
    </button>
  );
}
