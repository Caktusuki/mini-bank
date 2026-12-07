"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldAlert,
  UserCog,
  X,
} from "lucide-react";
import { useState } from "react";
import type { SessionUser } from "@/lib/types";

interface NavbarProps {
  user: SessionUser | null;
  backendMode?: string;
}

export function Navbar({ user, backendMode }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const navLinks = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/account", label: "Add / Edit Account", icon: UserCog },
    { href: "/admin", label: "Admin Panel", icon: ShieldAlert },
  ];

  return (
    <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/dashboard" className="flex items-center gap-2.5 font-semibold">
          <span className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
            <Landmark className="w-5 h-5" />
          </span>
          <div className="leading-tight">
            <span className="text-base tracking-tight block">VaultLite Bank</span>
            <span className="text-[11px] text-slate-400 font-normal hidden sm:block">
              {backendMode === "supabase"
                ? "Supabase Cloud"
                : "Local Dev Storage"}
            </span>
          </div>
        </Link>

        {user && (
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition ${
                    active
                      ? "bg-emerald-500 text-slate-950"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden sm:flex flex-col items-end text-xs">
                <span className="font-medium text-white">{user.name}</span>
                <span className="text-slate-400 uppercase tracking-wider text-[10px]">
                  {user.role} • {user.mobile}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="md:hidden p-2 rounded-lg bg-slate-800 text-slate-200"
                aria-label="Toggle Menu"
              >
                {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-sm font-semibold"
            >
              Login
            </Link>
          )}
        </div>
      </div>

      {user && menuOpen && (
        <div className="md:hidden border-t border-slate-800 bg-slate-900 px-4 py-3 space-y-1.5">
          <div className="pb-2 mb-2 border-b border-slate-800 text-xs text-slate-400">
            Signed in as <strong className="text-white">{user.name}</strong> (
            {user.role.toUpperCase()})
          </div>
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium ${
                  active
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-rose-300 hover:bg-slate-800"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      )}
    </header>
  );
}
