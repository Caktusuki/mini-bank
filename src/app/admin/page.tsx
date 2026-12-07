"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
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
      <div className="min-h-screen bg-slate-50">
        <Navbar user={user} backendMode={backendMode} />
        <div className="max-w-6xl mx-auto p-6 text-sm text-slate-500">
          Verifying admin access...
        </div>
      </div>
    );
  }

  // Trap 3: Explicit Access Denied page when normal user types /admin
  if (accessDenied) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Navbar user={user} backendMode={backendMode} />
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-md space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-rose-700">Access Denied</h1>
            <p className="text-sm text-slate-600">
              HTTP 403 Forbidden — Only users with the <strong>admin</strong>{" "}
              role can view <span className="font-mono">/admin</span> and manage
              bank accounts.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <Link
                href={user ? "/dashboard" : "/login"}
                className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
              >
                {user ? "Back to Dashboard" : "Go to Login"}
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar user={user} backendMode={backendMode} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-emerald-600" />
              Bank Admin Console
            </h1>
            <p className="text-xs text-slate-500">
              Freeze/Unfreeze/Close accounts (Status Flow: ACTIVE → FROZEN →
              CLOSED) & audit all transactions.
            </p>
          </div>
        </div>

        {/* KPI Cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500 font-medium">Total Accounts</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {stats.totalAccounts}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {stats.activeAccounts} Active • {stats.frozenAccounts} Frozen •{" "}
                {stats.closedAccounts} Closed
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500 font-medium">
                Total Bank Balance
              </p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">
                {formatCurrency(stats.totalBalanceHeld)}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500 font-medium">
                Total Passbook Records
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {stats.totalTransactions}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500 font-medium">Status Rule</p>
              <p className="text-xs font-semibold text-slate-800 mt-1.5">
                ACTIVE → FROZEN → CLOSED
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Jumping ACTIVE → CLOSED is blocked
              </p>
            </div>
          </div>
        )}

        {actionError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
            {actionError}
          </div>
        )}

        {actionSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Accounts Management */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Customer Accounts ({accTotal})
              </h2>
              <p className="text-xs text-slate-500">
                Click Freeze to restrict an account to view-only, or test
                blocking an invalid status jump.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={accSearch}
                  onChange={(e) => {
                    setAccSearch(e.target.value);
                    setAccPage(1);
                  }}
                  placeholder="Search holder, mobile, acc#..."
                  className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <select
                value={accStatus}
                onChange={(e) => {
                  setAccStatus(e.target.value as AccountStatus | "ALL");
                  setAccPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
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
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3 pr-4">Account #</th>
                  <th className="py-3 pr-4">Holder & Mobile</th>
                  <th className="py-3 pr-4 text-right">Balance</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Status Actions (Trap 4)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {acc.accountNumber}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-900">
                        {acc.holderName}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {acc.mobile}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right font-semibold text-slate-900 whitespace-nowrap">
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
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-xs font-semibold"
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
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-semibold"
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
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                All Bank Transactions ({txnTotal})
              </h2>
              <p className="text-xs text-slate-500">
                Global passbook ledger across all accounts • 10 records/page
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={txnSearch}
                  onChange={(e) => {
                    setTxnSearch(e.target.value);
                    setTxnPage(1);
                  }}
                  placeholder="Search TXN ID, mobile, holder..."
                  className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <select
                value={txnType}
                onChange={(e) => {
                  setTxnType(e.target.value as TransactionType | "ALL");
                  setTxnPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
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
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3 pr-4">Transaction ID</th>
                  <th className="py-3 pr-4">Account / Holder</th>
                  <th className="py-3 pr-4">Type</th>
                  <th className="py-3 pr-4">Remark</th>
                  <th className="py-3 pr-4 text-right">Amount</th>
                  <th className="py-3 pr-4 text-right">Balance After</th>
                  <th className="py-3">Date & Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((txn) => (
                  <tr key={txn.id} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {txn.transactionId}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {txn.holderName}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {txn.accountNumber} • {txn.mobile}
                      </div>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          txn.type === "DEPOSIT"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {txn.type}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-700">{txn.note}</td>
                    <td
                      className={`py-3 pr-4 text-right font-semibold whitespace-nowrap ${
                        txn.type === "DEPOSIT"
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {txn.type === "DEPOSIT" ? "+" : "-"}
                      {formatCurrency(txn.amount)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-slate-800 whitespace-nowrap">
                      {formatCurrency(txn.balanceAfter)}
                    </td>
                    <td className="py-3 text-xs text-slate-500 whitespace-nowrap">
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
      </main>
    </div>
  );
}
