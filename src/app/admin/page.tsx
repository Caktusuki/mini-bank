"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Ban,
  CheckCircle2,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Users,
  Wallet,
} from "lucide-react";
import { AppShell, GreetingHeader, todayLabel } from "@/components/AppShell";
import { StatCard } from "@/components/StatCard";
import { Pagination } from "@/components/Pagination";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCurrency, formatDateTime } from "@/lib/format";
import type {
  AccountStatus,
  BankAccount,
  BankTransaction,
  SessionUser,
  TransactionType,
} from "@/lib/types";

interface AdminStats {
  totalAccounts: number;
  activeAccounts: number;
  frozenAccounts: number;
  closedAccounts: number;
  totalBalanceHeld: number;
  totalTransactions: number;
}

export default function AdminPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [backendMode, setBackendMode] = useState("local-json");
  const [accessDenied, setAccessDenied] = useState(false);
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [accTotal, setAccTotal] = useState(0);
  const [accPage, setAccPage] = useState(1);
  const [accTotalPages, setAccTotalPages] = useState(1);
  const [accSearch, setAccSearch] = useState("");
  const [accStatus, setAccStatus] = useState<AccountStatus | "ALL">("ALL");

  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [txnTotal, setTxnTotal] = useState(0);
  const [txnPage, setTxnPage] = useState(1);
  const [txnTotalPages, setTxnTotalPages] = useState(1);
  const [txnSearch, setTxnSearch] = useState("");
  const [txnType, setTxnType] = useState<TransactionType | "ALL">("ALL");

  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const fetchOverview = useCallback(async () => {
    const meRes = await fetch("/api/auth/me");
    const meData = await meRes.json();
    setUser(meData.user);
    setBackendMode(meData.mode || "local-json");

    if (!meData.user || meData.user.role !== "admin") {
      setAccessDenied(true);
      setLoading(false);
      return;
    }

    const qs = new URLSearchParams({
      accPage: String(accPage),
      accSearch,
      accStatus,
      txnPage: String(txnPage),
      txnSearch,
      txnType,
    });
    const res = await fetch(`/api/admin/overview?${qs.toString()}`);
    if (res.status === 403 || res.status === 401) {
      setAccessDenied(true);
      setLoading(false);
      return;
    }
    const data = await res.json();
    setStats(data.stats);
    setAccounts(data.accountsData?.accounts || []);
    setAccTotal(data.accountsData?.total || 0);
    setAccTotalPages(data.accountsData?.totalPages || 1);

    setTransactions(data.transactionsData?.transactions || []);
    setTxnTotal(data.transactionsData?.total || 0);
    setTxnTotalPages(data.transactionsData?.totalPages || 1);
    setAccessDenied(false);
    setLoading(false);
  }, [accPage, accSearch, accStatus, txnPage, txnSearch, txnType]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      accPage: String(accPage),
      accSearch,
      accStatus,
      txnPage: String(txnPage),
      txnSearch,
      txnType,
    });
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then(async (meData) => {
        if (!active) return;
        setUser(meData.user);
        setBackendMode(meData.mode || "local-json");
        if (!meData.user || meData.user.role !== "admin") {
          setAccessDenied(true);
          setLoading(false);
          return;
        }
        const res = await fetch(`/api/admin/overview?${qs.toString()}`);
        if (!active) return;
        if (res.status === 403 || res.status === 401) {
          setAccessDenied(true);
          setLoading(false);
          return;
        }
        const data = await res.json();
        if (!active) return;
        setStats(data.stats);
        setAccounts(data.accountsData?.accounts || []);
        setAccTotal(data.accountsData?.total || 0);
        setAccTotalPages(data.accountsData?.totalPages || 1);
        setTransactions(data.transactionsData?.transactions || []);
        setTxnTotal(data.transactionsData?.total || 0);
        setTxnTotalPages(data.transactionsData?.totalPages || 1);
        setAccessDenied(false);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accPage, accSearch, accStatus, txnPage, txnSearch, txnType]);

  async function handleStatusChange(accountId: string, nextStatus: AccountStatus) {
    setActionError("");
    setActionSuccess("");
    const res = await fetch(`/api/accounts/${accountId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || "Status transition blocked.");
      return;
    }
    setActionSuccess(
      `Account ${data.account.accountNumber} moved to ${data.account.status}.`
    );
    await fetchOverview();
  }

  if (loading) {
    return (
      <AppShell user={user} backendMode={backendMode}>
        <div className="py-10 text-sm text-muted">Verifying admin access...</div>
      </AppShell>
    );
  }

  // Trap 3: Explicit Access Denied page when normal user types /admin
  if (accessDenied) {
    return (
      <AppShell user={user} backendMode={backendMode}>
        <div className="flex items-center justify-center py-16">
          <div className="max-w-md w-full bg-white rounded-xl border border-rose-200 p-8 text-center shadow-sm space-y-4">
            <div className="w-14 h-14 mx-auto rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-rose-700">Access Denied</h1>
            <p className="text-sm text-muted">
              HTTP 403 Forbidden — Only users with the <strong>admin</strong>{" "}
              role can view <span className="font-mono">/admin</span> and manage
              bank accounts.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <Link
                href={user ? "/dashboard" : "/login"}
                className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
              >
                {user ? "Back to Dashboard" : "Go to Login"}
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell user={user} backendMode={backendMode}>
      <GreetingHeader
        name={user?.name ?? "Admin"}
        role="admin"
        subtitle={`Here's what's happening across VaultLite today, ${todayLabel()}.`}
        dateLabel={`As of ${todayLabel()}`}
        actions={
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-[#12222f] text-white text-[12.5px] font-semibold hover:bg-[#1b3243]"
          >
            Go to Overview
          </Link>
        }
      />

      <div className="space-y-6">

        {/* KPI Cards */}
        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard
              icon={Users}
              tint="teal"
              label={`${stats.activeAccounts} active · ${stats.closedAccounts} closed`}
              value={stats.totalAccounts}
            />
            <StatCard
              icon={ShieldCheck}
              tint="violet"
              label="Active customer accounts"
              value={stats.activeAccounts}
            />
            <StatCard
              icon={Lock}
              tint="amber"
              label="Frozen accounts"
              value={stats.frozenAccounts}
              chip={stats.frozenAccounts > 0 ? "Action needed" : undefined}
            />
            <StatCard
              icon={Wallet}
              tint="rose"
              label="Total balance held"
              value={formatCurrency(stats.totalBalanceHeld)}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg border border-line bg-white px-4 py-2.5 text-[11.5px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5 text-brand-600" />
            {stats?.totalTransactions ?? "—"} passbook records
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
            Status flow: ACTIVE → FROZEN → CLOSED (no jumps)
          </span>
        </div>

        {actionError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
            {actionError}
          </div>
        )}

        {actionSuccess && (
          <div className="p-3.5 rounded-xl bg-brand-50 border border-brand-200 text-brand-800 text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Accounts Management */}
        <section className="bg-white rounded-xl border border-line p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink">
                Customer Accounts ({accTotal})
              </h2>
              <p className="text-xs text-muted">
                Click Freeze to restrict an account to view-only, or test
                blocking an invalid status jump.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-[#98a2b3] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={accSearch}
                  onChange={(e) => {
                    setAccSearch(e.target.value);
                    setAccPage(1);
                  }}
                  placeholder="Search holder, mobile, acc#..."
                  className="pl-9 pr-3 py-2 rounded-xl border border-line text-sm"
                />
              </div>
              <select
                value={accStatus}
                onChange={(e) => {
                  setAccStatus(e.target.value as AccountStatus | "ALL");
                  setAccPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-line text-sm bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="FROZEN">FROZEN</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-line text-xs uppercase text-muted">
                  <th className="py-3 pr-4">Account #</th>
                  <th className="py-3 pr-4">Holder & Mobile</th>
                  <th className="py-3 pr-4 text-right">Balance</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Status Actions (Trap 4)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f4]">
                {accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-canvas/80">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#3f4954] whitespace-nowrap">
                      {acc.accountNumber}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-ink">
                        {acc.holderName}
                      </div>
                      <div className="text-xs font-mono text-muted">
                        {acc.mobile}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right font-semibold text-ink whitespace-nowrap">
                      {formatCurrency(acc.balance)}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <StatusBadge status={acc.status} />
                    </td>
                    <td className="py-3 whitespace-nowrap">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {acc.status === "ACTIVE" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(acc.id, "FROZEN")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold"
                            >
                              <Lock className="w-3 h-3" />
                              Freeze
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(acc.id, "CLOSED")}
                              title="Demonstrates Trap 4: Jumping ACTIVE -> CLOSED is blocked"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                            >
                              <Ban className="w-3 h-3" />
                              Close (Test Jump)
                            </button>
                          </>
                        )}
                        {acc.status === "FROZEN" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(acc.id, "ACTIVE")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-100 hover:bg-brand-200 text-brand-900 text-xs font-semibold"
                            >
                              <Unlock className="w-3 h-3" />
                              Unfreeze
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(acc.id, "CLOSED")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-semibold"
                            >
                              <Ban className="w-3 h-3" />
                              Close
                            </button>
                          </>
                        )}
                        {acc.status === "CLOSED" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(acc.id, "ACTIVE")}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line text-muted hover:bg-[#f3f5f7] text-xs font-semibold"
                          >
                            Reopen (Blocked)
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={accPage}
            totalPages={accTotalPages}
            total={accTotal}
            onPageChange={setAccPage}
          />
        </section>

        {/* All Transactions Audit Table */}
        <section className="bg-white rounded-xl border border-line p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink">
                All Bank Transactions ({txnTotal})
              </h2>
              <p className="text-xs text-muted">
                Global passbook ledger across all accounts • 10 records/page
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-[#98a2b3] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={txnSearch}
                  onChange={(e) => {
                    setTxnSearch(e.target.value);
                    setTxnPage(1);
                  }}
                  placeholder="Search TXN ID, mobile, holder..."
                  className="pl-9 pr-3 py-2 rounded-xl border border-line text-sm"
                />
              </div>
              <select
                value={txnType}
                onChange={(e) => {
                  setTxnType(e.target.value as TransactionType | "ALL");
                  setTxnPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-line text-sm bg-white"
              >
                <option value="ALL">All Types</option>
                <option value="DEPOSIT">DEPOSIT</option>
                <option value="WITHDRAW">WITHDRAW</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-line text-xs uppercase text-muted">
                  <th className="py-3 pr-4">Transaction ID</th>
                  <th className="py-3 pr-4">Account / Holder</th>
                  <th className="py-3 pr-4">Type</th>
                  <th className="py-3 pr-4">Remark</th>
                  <th className="py-3 pr-4 text-right">Amount</th>
                  <th className="py-3 pr-4 text-right">Balance After</th>
                  <th className="py-3">Date & Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f4]">
                {transactions.map((txn) => (
                  <tr key={txn.id} className="hover:bg-canvas/80">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#3f4954] whitespace-nowrap">
                      {txn.transactionId}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <div className="font-medium text-ink">
                        {txn.holderName}
                      </div>
                      <div className="text-xs font-mono text-muted">
                        {txn.accountNumber} • {txn.mobile}
                      </div>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          txn.type === "DEPOSIT"
                            ? "bg-brand-50 text-brand-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {txn.type}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-[#3f4954]">{txn.note}</td>
                    <td
                      className={`py-3 pr-4 text-right font-semibold whitespace-nowrap ${
                        txn.type === "DEPOSIT"
                          ? "text-brand-700"
                          : "text-rose-700"
                      }`}
                    >
                      {txn.type === "DEPOSIT" ? "+" : "-"}
                      {formatCurrency(txn.amount)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-ink whitespace-nowrap">
                      {formatCurrency(txn.balanceAfter)}
                    </td>
                    <td className="py-3 text-xs text-muted whitespace-nowrap">
                      {formatDateTime(txn.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={txnPage}
            totalPages={txnTotalPages}
            total={txnTotal}
            onPageChange={setTxnPage}
          />
        </section>
      </div>
    </AppShell>
  );
}
