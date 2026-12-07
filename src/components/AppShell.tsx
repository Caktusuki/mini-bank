"use client";

import type { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import type { SessionUser } from "@/lib/types";

interface AppShellProps {
  user: SessionUser | null;
  backendMode?: string;
  children: ReactNode;
}

export function AppShell({ user, backendMode, children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar user={user} backendMode={backendMode} />
      <div className="lg:pl-[264px]">
        <main className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 pb-5 mb-6 border-b border-line">
      <div>
        <h1 className="text-[26px] sm:text-[28px] font-semibold tracking-tight text-ink">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

interface GreetingHeaderProps {
  name: string;
  role: "user" | "admin";
  subtitle: string;
  dateLabel: string;
  actions?: ReactNode;
}

export function greetingFor(name: string): string {
  const first = name.split(" ").filter(Boolean)[0] ?? name;
  const hour = new Date().getHours();
  const part =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return `${part}, ${first}`;
}

export function GreetingHeader({
  name,
  role,
  subtitle,
  dateLabel,
  actions,
}: GreetingHeaderProps) {
  return (
    <div className="pb-6 mb-6 border-b border-line">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-[0.08em] border ${
              role === "admin"
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : "bg-brand-50 text-brand-700 border-brand-200"
            }`}
          >
            {role === "admin" ? "Admin mode" : "Customer mode"}
          </span>
          <h1 className="mt-2 text-[26px] sm:text-[29px] font-semibold tracking-tight text-ink">
            {greetingFor(name)}
          </h1>
          <p className="mt-1 text-[13px] text-muted">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-white border border-line text-[12px] font-medium text-[#4a564e]">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
            {dateLabel}
          </span>
          {actions}
        </div>
      </div>
    </div>
  );
}

export function todayLabel(): string {
  return new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
