"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeftRight,
  Landmark,
  LayoutGrid,
  LogOut,
  Menu,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/types";

interface SidebarProps {
  user: SessionUser | null;
  backendMode?: string;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid },
  { href: "/transactions", label: "Transaction History", icon: ArrowLeftRight },
  { href: "/account", label: "Account & KYC", icon: Wallet },
  { href: "/admin", label: "Admin Console", icon: ShieldCheck },
];

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function Sidebar({ user, backendMode }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const nav = (
    <nav className="flex-1 space-y-1 px-3 py-2">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className={`flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13.5px] font-medium transition ${
              active
                ? "bg-brand-50 text-brand-700"
                : "text-[#5c6672] hover:bg-[#f4f6f8] hover:text-ink"
            }`}
          >
            <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const footer = user ? (
    <div className="border-t border-line p-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 shrink-0 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center text-[12px] font-bold">
          {initials(user.name)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-ink">
            {user.name}
          </p>
          <p className="truncate text-[11px] uppercase tracking-wide text-muted">
            {user.role} · {backendMode === "supabase" ? "Supabase" : "Local"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Log out"
          className="p-2 rounded-lg text-muted hover:bg-[#f4f6f8] hover:text-ink transition"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  ) : (
    <div className="border-t border-line p-4">
      <Link
        href="/login"
        className="flex items-center justify-center rounded-lg bg-brand-600 px-3 py-2 text-[13px] font-semibold text-white hover:bg-brand-700"
      >
        Sign in
      </Link>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="lg:hidden sticky top-0 z-40 h-14 bg-white border-b border-line flex items-center justify-between px-4">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-brand-600 text-white flex items-center justify-center">
            <Landmark className="w-4 h-4" />
          </span>
          <span className="text-[14px] font-semibold tracking-tight">
            VaultLite
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="p-2 rounded-lg text-muted hover:bg-[#f4f6f8]"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-30 w-[264px] flex-col bg-white border-r border-line">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 px-6 pt-6 pb-5"
        >
          <span className="w-9 h-9 rounded-[10px] bg-brand-600 text-white flex items-center justify-center">
            <Landmark className="w-[18px] h-[18px]" />
          </span>
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold tracking-tight text-ink">
              VaultLite
            </span>
            <span className="block text-[11px] text-muted">
              Mini Digital Bank
            </span>
          </span>
        </Link>
        {nav}
        {footer}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-slate-900/30"
          />
          <div className="absolute inset-y-0 left-0 w-[280px] bg-white flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-5 pt-5 pb-4">
              <Link href="/dashboard" className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center">
                  <Landmark className="w-4 h-4" />
                </span>
                <span className="text-[14px] font-semibold">VaultLite</span>
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-lg text-muted hover:bg-[#f4f6f8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {nav}
            {footer}
          </div>
        </div>
      )}
    </>
  );
}
