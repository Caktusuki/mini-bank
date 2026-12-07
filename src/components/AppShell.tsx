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
        {subtitle && (
          <p className="mt-1 text-[13px] text-muted">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
