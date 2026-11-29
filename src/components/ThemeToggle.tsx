"use client";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  function toggle() {
    const el = document.documentElement;
    const dark = el.dataset.theme
      ? el.dataset.theme === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    el.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("theme", el.dataset.theme); } catch {}
  }
  return (
    <button onClick={toggle} className="btn-ghost h-9 w-9 px-0" aria-label="تبديل الوضع الليلي">
      <Sun size={18} className="hidden dark:block" />
      <Moon size={18} className="dark:hidden" />
    </button>
  );
}
