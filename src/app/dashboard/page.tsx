"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  PlusCircle,
  Search,
  Wallet,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Pagination } from "@/components/Pagination";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCurrency, formatDateTime } from "@/lib/format";
import type {
  BankAccount,
  BankTransaction,
  SessionUser,
  TransactionType,
} from "@/lib/types";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [account, setAccount] = useState<BankAccount | null>(null);
  const [backendMode, setBackendMode] = useState<string>("local-json");
  const [loadingAuth, setLoadingAuth] = useState(true);

  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [totalTxns, setTotalTxns] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TransactionType | "ALL">("ALL");
  const [loadingTxns, setLoadingTxns] = useState(false);

  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [txnError, setTxnError] = useState("");
  const [txnSuccess, setTxnSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadTransactions = useCallback(async () => {
    const qs = new URLSearchParams({
      page: String(page),
      limit: "10",
      search,
      type: typeFilter,
    });
    const res = await fetch(`/api/transactions?${qs.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setTransactions(data.transactions || []);
      setTotalTxns(data.total || 0);
      setTotalPages(data.totalPages || 1);
    }
    setLoadingTxns(false);
  }, [page, search, typeFilter]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (!data.user) {
          router.replace("/login");
          return;
        }
        setUser(data.user);
        setAccount(data.account);
        setBackendMode(data.mode || "local-json");
        setLoadingAuth(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (loadingAuth || !account) return;
    let active = true;
    const qs = new URLSearchParams({
      page: String(page),
      limit: "10",
      search,
      type: typeFilter,
    });
    fetch(`/api/transactions?${qs.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setTransactions(data.transactions || []);
        setTotalTxns(data.total || 0);
        setTotalPages(data.totalPages || 1);
        setLoadingTxns(false);
      });
    return () => {
      active = false;
    };
  }, [loadingAuth, account, page, search, typeFilter]);

  async function handleTransaction(type: TransactionType) {
    if (!account) return;
    setTxnError("");
    setTxnSuccess("");

    if (account.status === "FROZEN") {
      setTxnError("Account is Frozen. Only view balance is allowed.");
      return;
    }
    if (account.status === "CLOSED") {
      setTxnError("Account is Closed. No transactions allowed.");
      return;
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setTxnError("Please enter a valid positive amount.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: account.id,
          type,
          amount: numericAmount,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTxnError(data.error || "Transaction failed.");
        return;
      }

      setAccount((prev) =>
        prev ? { ...prev, balance: data.balance } : prev
      );
      setAmount("");
      setNote("");
      setTxnSuccess(
        `${type === "DEPOSIT" ? "Deposited" : "Withdrew"} ${formatCurrency(
          numericAmount
        )} • Txn ID: ${data.transaction.transactionId}`
      );
      setPage(1);
      await loadTransactions();
    } catch {
      setTxnError("Network error while processing transaction.");
    } finally {
      setSubmitting(false);
    }
  }

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    loadTransactions();
  }

  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar user={null} />
        <div className="max-w-6xl mx-auto p-6 text-slate-500 text-sm">
          Loading dashboard...
        </div>
      </div>
    );
  }

  const isFrozenOrClosed =
    account?.status === "FROZEN" || account?.status === "CLOSED";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar user={user} backendMode={backendMode} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!account ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Wallet className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              No Bank Account Found Yet
            </h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {user?.role === "admin"
                ? "You are signed in as Admin. Visit the Admin Panel to manage all customer accounts and transactions, or open a personal account."
                : "Open your digital bank account with your mobile number and KYC ID proof to start depositing and tracking your passbook."}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/account"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
              >
                <PlusCircle className="w-4 h-4" />
                Open Bank Account
              </Link>
              {user?.role === "admin" && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
                >
                  Go to Admin Panel
                </Link>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Top summary + Deposit/Withdraw */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <section className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-6 shadow-md flex flex-col justify-between gap-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                      Account Balance
                    </p>
                    <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mt-1">
                      {formatCurrency(account.balance)}
                    </h1>
                  </div>
                  <StatusBadge status={account.status} />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-white/5 border border-white/10 rounded-xl p-3.5">
                  <div>
                    <span className="text-slate-400 block">Account Holder</span>
                    <span className="font-semibold text-white">
                      {account.holderName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Account Number</span>
                    <span className="font-mono font-semibold text-emerald-300">
                      {account.accountNumber}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Registered Mobile</span>
                    <span className="font-mono text-white">{account.mobile}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">KYC ID Proof</span>
                    {account.idProofUrl ? (
                      <a
                        href={account.idProofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-300 underline font-medium"
                      >
                        {account.idProofName || "View Proof"}
                      </a>
                    ) : (
                      <Link href="/account" className="text-amber-300 underline">
                        Upload KYC
                      </Link>
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-slate-300 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    Status Flow: <strong>ACTIVE</strong> →{" "}
                    <strong>FROZEN</strong> → <strong>CLOSED</strong> (No
                    status jumps)
                  </span>
                </div>
              </section>

              <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Deposit & Withdraw
                    </h2>
                    <p className="text-xs text-slate-500">
                      Every transaction generates a unique Transaction ID and
                      Passbook entry.
                    </p>
                  </div>
                  <Link
                    href="/account"
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Edit Account / KYC →
                  </Link>
                </div>

                {account.status === "FROZEN" && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>Account is Frozen:</strong> Only viewing balance
                      and passbook is allowed. Deposits and withdrawals are
                      blocked until Admin unfreezes your account.
                    </div>
                  </div>
                )}

                {account.status === "CLOSED" && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
                    <strong>Account is Closed:</strong> No further transactions
                    are permitted.
                  </div>
                )}

                {txnError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
                    {txnError}
                  </div>
                )}

                {txnSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{txnSuccess}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="e.g. 1500"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Remark / Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="e.g. UPI savings or ATM cash"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    disabled={submitting || isFrozenOrClosed}
                    onClick={() => handleTransaction("DEPOSIT")}
                    className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition disabled:opacity-60 disabled:cursor-not-allowed ${
                      isFrozenOrClosed
                        ? "bg-slate-200 text-slate-600"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white"
                    }`}
                  >
                    <ArrowDownLeft className="w-4 h-4" />
                    Deposit Money
                  </button>
                  <button
                    type="button"
                    disabled={submitting || isFrozenOrClosed}
                    onClick={() => handleTransaction("WITHDRAW")}
                    className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition disabled:opacity-60 disabled:cursor-not-allowed ${
                      isFrozenOrClosed
                        ? "bg-slate-200 text-slate-600"
                        : "bg-slate-900 hover:bg-slate-800 text-white"
                    }`}
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    Withdraw Money
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Tip: Try withdrawing more than your balance to verify the{" "}
                  <strong>&quot;Insufficient Funds&quot;</strong> negative-balance
                  guard.
                </p>
              </section>
            </div>

            {/* Passbook Table */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Digital Passbook ({totalTxns} entries)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Search by Transaction ID or remark • Filter by Deposit /
                    Withdraw • 10 records per page
                  </p>
                </div>

                <form
                  onSubmit={onSearchSubmit}
                  className="flex flex-wrap items-center gap-2"
                >
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Search TXN ID or note..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <select
                    value={typeFilter}
                    onChange={(e) => {
                      setTypeFilter(e.target.value as TransactionType | "ALL");
                      setPage(1);
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="ALL">All Types</option>
                    <option value="DEPOSIT">Deposits Only</option>
                    <option value="WITHDRAW">Withdrawals Only</option>
                  </select>
                </form>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-3 pr-4">Transaction ID</th>
                      <th className="py-3 pr-4">Type</th>
                      <th className="py-3 pr-4">Remark</th>
                      <th className="py-3 pr-4 text-right">Amount</th>
                      <th className="py-3 pr-4 text-right">Balance After</th>
                      <th className="py-3">Date & Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingTxns ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          Loading passbook entries...
                        </td>
                      </tr>
                    ) : transactions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          No matching transactions found.
                        </td>
                      </tr>
                    ) : (
                      transactions.map((txn) => (
                        <tr key={txn.id} className="hover:bg-slate-50/80">
                          <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                            {txn.transactionId}
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                                txn.type === "DEPOSIT"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {txn.type === "DEPOSIT" ? (
                                <ArrowDownLeft className="w-3 h-3" />
                              ) : (
                                <ArrowUpRight className="w-3 h-3" />
                              )}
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
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={page}
                totalPages={totalPages}
                total={totalTxns}
                onPageChange={setPage}
              />
            </section>
          </>
        )}
      </main>
    </div>
  );
}
