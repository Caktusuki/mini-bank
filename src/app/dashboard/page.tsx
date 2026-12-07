"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  FileText,
  Lock,
  PlusCircle,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { AppShell, GreetingHeader, todayLabel } from "@/components/AppShell";
import { BankCardPreview } from "@/components/BankCardPreview";
import { StatCard } from "@/components/StatCard";
import { Pagination } from "@/components/Pagination";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { apiJson, apiFetch } from "@/lib/api-client";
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
  const [adminStats, setAdminStats] = useState<{
    totalDepositsVolume: number;
    activeAccounts: number;
    frozenAccounts: number;
    totalTransactions: number;
  } | null>(null);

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
    try {
      const data = await apiJson(`/api/transactions?${qs.toString()}`);
      setTransactions(data.transactions || []);
      setTotalTxns(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch {
      // handleApiError already surfaced; keep loading false
    }
    setLoadingTxns(false);
  }, [page, search, typeFilter]);

  useEffect(() => {
    let active = true;
    apiJson("/api/auth/me")
      .then((data) => {
        if (!active) return;
        if (!data.user) {
          router.replace("/login");
          return;
        }
        setUser(data.user);
        setAccount(data.account);
        setBackendMode(data.mode || "azure-blob");
        setLoadingAuth(false);
        if (data.user.role === "admin") {
          apiJson("/api/admin/overview")
            .then((overview) => {
              if (active && overview?.stats) setAdminStats(overview.stats);
            })
            .catch(() => {});
        }
      })
      .catch(() => {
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
    (async () => {
      try {
        const data = await apiJson(`/api/transactions?${qs.toString()}`);
        if (!active || !data) return;
        setTransactions(data.transactions || []);
        setTotalTxns(data.total || 0);
        setTotalPages(data.totalPages || 1);
        setLoadingTxns(false);
      } catch {
        if (!active) return;
        setLoadingTxns(false);
      }
    })();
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
      const result = await apiFetch("/api/transactions", {
        method: "POST",
        body: JSON.stringify({
          accountId: account.id,
          type,
          amount: numericAmount,
          note,
        }),
      });
      const data = await result.json();
      if (!result.ok) {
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
      <AppShell user={null}>
        <div className="py-10 text-sm text-muted">Loading dashboard...</div>
      </AppShell>
    );
  }

  const isFrozenOrClosed =
    account?.status === "FROZEN" || account?.status === "CLOSED";

  return (
    <AppShell user={user} backendMode={backendMode}>
      <GreetingHeader
        name={user?.name ?? "there"}
        role={user?.role === "admin" ? "admin" : "user"}
        subtitle={
          user?.role === "admin"
            ? `Here's what's happening across VaultLite today, ${todayLabel()}.`
            : `Here's what's happening with your account today, ${todayLabel()}.`
        }
        dateLabel={`As of ${todayLabel()}`}
        actions={
          user?.role === "admin" ? (
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-[#12222f] text-white text-[12.5px] font-semibold hover:bg-[#1b3243]"
            >
              Go to Admin Panel
            </Link>
          ) : account ? (
            <Link
              href="/transactions"
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-[#12222f] text-white text-[12.5px] font-semibold hover:bg-[#1b3243]"
            >
              View transactions
            </Link>
          ) : (
            <Link
              href="/account"
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-[#12222f] text-white text-[12.5px] font-semibold hover:bg-[#1b3243]"
            >
              Open an account
            </Link>
          )
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {user?.role === "admin" ? (
          <>
            <StatCard
              icon={Wallet}
              tint="teal"
              label="Total deposits across accounts"
              value={formatCurrency(adminStats?.totalDepositsVolume ?? 0)}
            />
            <StatCard
              icon={Users}
              tint="violet"
              label="Active customer accounts"
              value={adminStats?.activeAccounts ?? "—"}
            />
            <StatCard
              icon={Lock}
              tint="amber"
              label="Frozen accounts"
              value={adminStats?.frozenAccounts ?? "—"}
              chip={
                adminStats && adminStats.frozenAccounts > 0
                  ? "Action needed"
                  : undefined
              }
            />
            <StatCard
              icon={ArrowLeftRight}
              tint="rose"
              label="Passbook records"
              value={adminStats?.totalTransactions ?? "—"}
            />
          </>
        ) : (
          <>
            <StatCard
              icon={Wallet}
              tint="teal"
              label="Available balance"
              value={formatCurrency(account?.balance ?? 0)}
            />
            <StatCard
              icon={ArrowLeftRight}
              tint="violet"
              label="Passbook records"
              value={totalTxns}
            />
            <StatCard
              icon={ShieldCheck}
              tint="teal"
              label="Account status"
              value={account?.status ?? "Not opened"}
              chip={account?.status === "ACTIVE" ? "Active" : undefined}
            />
            <StatCard
              icon={FileText}
              tint="amber"
              label="KYC ID proof"
              value={account?.idProofUrl ? "Uploaded" : "Pending"}
              chip={account?.idProofUrl ? undefined : "Action needed"}
            />
          </>
        )}
      </div>

      <div className="space-y-6 mt-6">
        {!account ? (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
            <div className="bg-white rounded-xl border border-line p-6 sm:p-7 flex flex-col justify-between gap-8">
              <div>
                <span className="w-11 h-11 rounded-xl bg-[#e5f6f2] text-[#0f766e] flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </span>
                <h2 className="mt-4 text-[17px] font-semibold text-ink">
                  No personal bank account yet
                </h2>
                <p className="mt-1.5 max-w-lg text-[12.5px] leading-relaxed text-muted">
                  {user?.role === "admin"
                    ? "You're signed in as Admin, so there's nothing to manage here personally. Head to the Admin Console to oversee every customer account and transaction, or open a personal account of your own."
                    : "Open your digital bank account with your mobile number and KYC ID proof to start depositing and tracking your passbook."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/account"
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#0f766e] text-white text-[12.5px] font-semibold hover:bg-[#115e59]"
                >
                  <PlusCircle className="w-4 h-4" />
                  Open Bank Account
                </Link>
                <Link
                  href={user?.role === "admin" ? "/admin" : "/transactions"}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-line bg-white text-[#3f4954] text-[12.5px] font-semibold hover:bg-[#f6f8fa]"
                >
                  {user?.role === "admin" ? "Go to Admin Panel" : "View transactions"}
                </Link>
              </div>
            </div>
            <BankCardPreview holder={null} accountNumber={null} />
          </div>
        ) : (
          <>
            {/* Top summary + Deposit/Withdraw */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <section className="lg:col-span-8 bg-white border border-line rounded-xl p-6 shadow-sm flex flex-col justify-between gap-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted font-semibold">
                      Available Balance
                    </p>
                    <h2 className="text-[34px] leading-tight font-semibold tracking-tight mt-1 text-ink">
                      {formatCurrency(account.balance)}
                    </h2>
                  </div>
                  <StatusBadge status={account.status} />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-[#f8fafb] border border-line rounded-lg p-3.5">
                  <div>
                    <span className="text-muted block">Account Holder</span>
                    <span className="font-semibold text-ink">
                      {account.holderName}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted block">Account Number</span>
                    <span className="font-mono font-semibold text-brand-700">
                      {account.accountNumber}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted block">Registered Mobile</span>
                    <span className="font-mono text-ink">{account.mobile}</span>
                  </div>
                  <div>
                    <span className="text-muted block">KYC ID Proof</span>
                    {account.idProofUrl ? (
                      <a
                        href={account.idProofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-brand-700 underline font-medium"
                      >
                        {account.idProofName || "View Proof"}
                      </a>
                    ) : (
                      <Link href="/account" className="text-amber-600 underline">
                        Upload KYC
                      </Link>
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-muted flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>
                    Status Flow: <strong>ACTIVE</strong> →{" "}
                    <strong>FROZEN</strong> → <strong>CLOSED</strong> (No
                    status jumps)
                  </span>
                </div>
              </section>

              <div className="lg:col-span-4">
                <BankCardPreview
                  holder={account.holderName}
                  accountNumber={account.accountNumber}
                />
              </div>
            </div>

            <section className="bg-white rounded-xl border border-line p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[15px] font-semibold text-ink">
                      Deposit & Withdraw
                    </h2>
                    <p className="text-xs text-muted">
                      Every transaction generates a unique Transaction ID and
                      Passbook entry.
                    </p>
                  </div>
                  <Link
                    href="/account"
                    className="text-xs font-semibold text-brand-700 hover:underline"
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
                  <div className="p-3 rounded-xl bg-brand-50 border border-brand-200 text-brand-800 text-sm font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />
                    <span>{txnSuccess}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#3f4954] mb-1.5">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="e.g. 1500"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3f4954] mb-1.5">
                      Remark / Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="e.g. UPI savings or ATM cash"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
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
                        ? "bg-slate-200 text-muted"
                        : "bg-brand-600 hover:bg-brand-700 text-white"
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
                        ? "bg-slate-200 text-muted"
                        : "border border-line bg-white text-[#3f4954] hover:bg-[#f6f8fa]"
                    }`}
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    Withdraw Money
                  </button>
                </div>
                <p className="text-[11px] text-muted">
                  Tip: Try withdrawing more than your balance to verify the{" "}
                  <strong>&quot;Insufficient Funds&quot;</strong> negative-balance
                  guard.
                </p>
            </section>

            {/* Passbook Table */}
            <section className="bg-white rounded-xl border border-line p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-ink">
                    Digital Passbook ({totalTxns} entries)
                  </h2>
                  <p className="text-xs text-muted">
                    Search by Transaction ID or remark • Filter by Deposit /
                    Withdraw • 10 records per page
                  </p>
                </div>

                <form
                  onSubmit={onSearchSubmit}
                  className="flex flex-wrap items-center gap-2"
                >
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-4 h-4 text-[#98a2b3] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Search TXN ID or note..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                  <select
                    value={typeFilter}
                    onChange={(e) => {
                      setTypeFilter(e.target.value as TransactionType | "ALL");
                      setPage(1);
                    }}
                    className="px-3 py-2 rounded-xl border border-line text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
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
                    <tr className="border-b border-line text-xs uppercase text-muted">
                      <th className="py-3 pr-4">Transaction ID</th>
                      <th className="py-3 pr-4">Type</th>
                      <th className="py-3 pr-4">Remark</th>
                      <th className="py-3 pr-4 text-right">Amount</th>
                      <th className="py-3 pr-4 text-right">Balance After</th>
                      <th className="py-3">Date & Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef1f4]">
                    {loadingTxns ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-[#98a2b3]">
                          Loading passbook entries...
                        </td>
                      </tr>
                    ) : transactions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-[#98a2b3]">
                          No matching transactions found.
                        </td>
                      </tr>
                    ) : (
                      transactions.map((txn) => (
                        <tr key={txn.id} className="hover:bg-canvas/80">
                          <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#3f4954] whitespace-nowrap">
                            {txn.transactionId}
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                                txn.type === "DEPOSIT"
                                  ? "bg-brand-50 text-brand-700"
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
      </div>
    </AppShell>
  );
}
