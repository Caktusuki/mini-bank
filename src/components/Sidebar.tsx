"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeftRight,
  LayoutGrid,
  LogOut,
  Menu,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/types";
import { apiUrl, setAuthToken } from "@/lib/api-client";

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

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        className={`rounded-[10px] bg-gradient-to-br from-teal-400 to-emerald-500 text-white flex items-center justify-center shadow-[0_0_0_1px_rgba(255,255,255,0.08)] ${
          compact ? "w-8 h-8" : "w-9 h-9"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className={compact ? "w-4 h-4" : "w-[18px] h-[18px]"}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 21h18" />
          <path d="M5 21V9l7-5 7 5v12" />
          <path d="M9 21v-6h6v6" />
        </svg>
      </span>
      <span className="leading-tight">
        <span
          className={`block font-semibold tracking-tight text-white ${
            compact ? "text-[14px]" : "text-[15px]"
          }`}
        >
          VaultLite
        </span>
        <span className="block text-[11px] text-[#7e93a3]">
          Mini Digital Bank
        </span>
      </span>
    </span>
  );
}

export function Sidebar({ user, backendMode }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    await fetch(apiUrl("/api/auth/logout"), { method: "POST" });
    setAuthToken(null);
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
            className={`flex items-center gap-3 rounded-[9px] px-3 py-2.5 text-[13px] font-medium transition ${
              active
                ? "bg-[#0f2a3a] text-white border border-[#1c4356]"
                : "text-[#92a7b6] border border-transparent hover:bg-[#112535] hover:text-white"
            }`}
          >
            <Icon
              className={`w-[17px] h-[17px] ${
                active ? "text-teal-300" : "text-[#7e93a3]"
              }`}
              strokeWidth={1.9}
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const footer = user ? (
    <div className="border-t border-[#17303f] p-3.5">
      <div className="flex items-center gap-3 rounded-[10px] bg-[#0a1723] border border-[#17303f] px-2.5 py-2">
        <div className="w-9 h-9 shrink-0 rounded-full bg-gradient-to-br from-[#7c5cff] to-[#5b3df0] text-white flex items-center justify-center text-[12px] font-bold ring-2 ring-[#14283a]">
          {initials(user.name)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-semibold text-white">
            {user.name}
          </p>
          <p className="truncate text-[10px] uppercase tracking-wide text-[#7e93a3]">
            {user.role} · {backendMode === "supabase" ? "Supabase" : "Local"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Log out"
          className="p-1.5 rounded-md text-[#8ca3b3] hover:bg-[#13293a] hover:text-white transition"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  ) : (
    <div className="border-t border-[#17303f] p-4">
      <Link
        href="/login"
        className="flex items-center justify-center rounded-lg bg-teal-500 px-3 py-2 text-[13px] font-semibold text-[#05141f] hover:bg-teal-400"
      >
        Sign in
      </Link>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="lg:hidden sticky top-0 z-40 h-14 bg-[#0b1c2b] border-b border-[#17303f] flex items-center justify-between px-4">
        <Link href="/dashboard">
          <BrandMark compact />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="p-2 rounded-lg text-[#92a7b6] hover:bg-[#112535] hover:text-white"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-30 w-[264px] flex-col bg-gradient-to-b from-[#0b1c2b] to-[#091622] border-r border-[#17303f]">
        <Link href="/dashboard" className="flex items-center px-6 pt-6 pb-5">
          <BrandMark />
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
            className="absolute inset-0 bg-black/40"
          />
          <div className="absolute inset-y-0 left-0 w-[280px] bg-gradient-to-b from-[#0b1c2b] to-[#091622] flex flex-col shadow-2xl border-r border-[#17303f]">
            <div className="flex items-center justify-between px-5 pt-5 pb-4">
              <Link href="/dashboard" onClick={() => setOpen(false)}>
                <BrandMark compact />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-lg text-[#92a7b6] hover:bg-[#112535] hover:text-white"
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
