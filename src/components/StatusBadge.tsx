"use client";

import type { AccountStatus } from "@/lib/types";

const STYLES: Record<AccountStatus, string> = {
  ACTIVE: "bg-brand-100 text-brand-800 border-brand-200",
  FROZEN: "bg-amber-100 text-amber-800 border-amber-200",
  CLOSED: "bg-rose-100 text-rose-800 border-rose-200",
};

export function StatusBadge({ status }: { status: AccountStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STYLES[status]}`}
    >
      {status}
    </span>
  );
}
