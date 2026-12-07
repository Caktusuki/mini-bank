"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Search,
} from "lucide-react";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Pagination } from "@/components/Pagination";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { apiJson, apiFetch } from "@/lib/api-client";
import type {
  BankAccount,
  BankTransaction,
  SessionUser,
  TransactionType,
} from "@/lib/types";

const PAGE_LIMIT = 10;
const EXPORT_LIMIT = 50;

function toCsv(rows: BankTransaction[]): string {
  const header = [
    "Date",
    "Transaction ID",
    "Type",
    "Amount",
    "Balance After",
    "Remark",
    "Account Number",
    "Holder",
  ];
  const escape = (value: string | number) =>
    `"${String(value).replace(/"/g, '""')}"`;
  const lines = rows.map((t) =>
    [
      t.createdAt,
      t.transactionId,
      t.type,
      t.amount,
      t.balanceAfter,
      t.note,
      t.accountNumber,
      t.holderName,
    ]
      .map(escape)
      .join(",")
  );
  return [header.map(escape).join(","), ...lines].join("\n");
}

export default function TransactionsPage() {
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<SessionUser | null>(null);
  const [account, setAccount] = useState<BankAccount | null>(null);
  const [backendMode, setBackendMode] = useState("local-json");
  const [loadingAuth, setLoadingAuth] = useState(true);

  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TransactionType | "ALL">("ALL");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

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
      })
      .catch(() => {
        if (active) router.replace("/login");
      });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (loadingAuth) return;
    let active = true;
    const qs = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_LIMIT),
      search,
      type: typeFilter,
    });
    (async () => {
      try {
        const data = await apiJson(`/api/transactions?${qs.toString()}`);
        if (!active || !data) return;
        setTransactions(data.transactions || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
        setLoading(false);
      } catch {
        if (!active) return;
        setError("Could not load transactions.");
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadingAuth, page, search, typeFilter]);

  const handleExport = useCallback(async () => {
    setError("");
    setExporting(true);
    try {
      const collected: BankTransaction[] = [];
      let currentPage = 1;
      let pages = 1;
      do {
        const qs = new URLSearchParams({
          page: String(currentPage),
          limit: String(EXPORT_LIMIT),
          search,
          type: typeFilter,
        });
        const res = await apiFetch(`/api/transactions?${qs.toString()}`);
        if (!res.ok) throw new Error("Export failed");
        const data = await res.json();
        collected.push(...(data.transactions || []));
        pages = data.totalPages || 1;
        currentPage += 1;
      } while (currentPage <= pages);

      if (collected.length === 0) {
        setError("No transactions to export.");
        return;
      }
      const blob = new Blob([toCsv(collected)], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `vaultlite-transactions-${new Date()
        .toISOString()
        .slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Could not export transactions. Please try again.");
    } finally {
      setExporting(false);
    }
  }, [search, typeFilter]);

  if (loadingAuth) {
    return (
      <AppShell user={null}>
        <div className="py-10 text-sm text-muted">Loading transaction history...</div>
      </AppShell>
    );
  }

  return (
    <AppShell user={user} backendMode={backendMode}>
      <PageHeader
        title="Transaction History"
        subtitle={
          account
            ? `${account.accountNumber} · ${account.holderName}`
            : "All passbook entries"
        }
        actions={
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting || total === 0}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-white border border-line text-[13px] font-semibold text-[#3f4954] hover:bg-[#f6f8fa] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            {exporting ? "Exporting..." : "Export"}
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#98a2b3] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => {
                setLoading(true);
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search TXN ID or remark..."
              className="h-10 w-full sm:w-[300px] pl-9 pr-14 rounded-lg border border-line bg-white text-[13px] text-ink placeholder:text-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500"
            />
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center gap-0.5 rounded border border-line bg-[#fafbfc] px-1.5 py-0.5 text-[10px] font-medium text-muted">
              ⌘K
            </kbd>
          </div>
          <select
            value={typeFilter}
            onChange={(e) => {
              setLoading(true);
              setTypeFilter(e.target.value as TransactionType | "ALL");
              setPage(1);
            }}
            className="h-10 px-3 rounded-lg border border-line bg-white text-[13px] text-[#3f4954] focus:outline-none focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500"
          >
            <option value="ALL">All types</option>
            <option value="DEPOSIT">Deposits</option>
            <option value="WITHDRAW">Withdrawals</option>
          </select>
        </div>

        <div className="flex items-center gap-6 text-right">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted">Records</p>
            <p className="text-[15px] font-semibold text-ink">{total}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted">Page</p>
            <p className="text-[15px] font-semibold text-ink">
              {page} / {totalPages}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700">
          {error}
        </div>
      )}

      <section className="bg-white rounded-xl border border-line shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-line text-[11px] uppercase tracking-wide text-muted">
                <th className="py-3 pl-5 pr-4 font-semibold">Date</th>
                <th className="py-3 pr-4 font-semibold">Transaction</th>
                <th className="py-3 pr-4 font-semibold">Transaction ID</th>
                <th className="py-3 pr-4 font-semibold text-right">Amount</th>
                <th className="py-3 pr-4 font-semibold">Remark</th>
                <th className="py-3 pr-4 font-semibold text-right">
                  Remaining Balance
                </th>
                <th className="py-3 pr-5 font-semibold">Account</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f4]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted">
                    Loading passbook entries...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted">
                    No matching transactions found.
                  </td>
                </tr>
              ) : (
                transactions.map((txn) => (
                  <tr key={txn.id} className="hover:bg-[#fafbfc]">
                    <td className="py-4 pl-5 pr-4 whitespace-nowrap">
                      <div className="font-medium text-ink">
                        {formatDateTime(txn.createdAt).split(",")[0]}
                      </div>
                      <div className="text-[11.5px] text-muted">
                        {formatDateTime(txn.createdAt).split(",")[1]?.trim()}
                      </div>
                    </td>
                    <td className="py-4 pr-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11.5px] font-semibold ${
                          txn.type === "DEPOSIT"
                            ? "bg-brand-50 text-brand-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {txn.type === "DEPOSIT" ? (
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        )}
                        {txn.type === "DEPOSIT" ? "Deposit" : "Withdrawal"}
                      </span>
                    </td>
                    <td className="py-4 pr-4 font-mono text-[11.5px] font-medium text-[#3f4954] whitespace-nowrap">
                      {txn.transactionId}
                    </td>
                    <td
                      className={`py-4 pr-4 text-right font-semibold whitespace-nowrap ${
                        txn.type === "DEPOSIT" ? "text-brand-700" : "text-rose-700"
                      }`}
                    >
                      {txn.type === "DEPOSIT" ? "+" : "−"}
                      {formatCurrency(txn.amount)}
                    </td>
                    <td className="py-4 pr-4 text-[#3f4954]">{txn.note}</td>
                    <td className="py-4 pr-4 text-right font-mono text-[12px] text-ink whitespace-nowrap">
                      {formatCurrency(txn.balanceAfter)}
                    </td>
                    <td className="py-4 pr-5 whitespace-nowrap">
                      <div className="font-medium text-ink">
                        {txn.holderName}
                      </div>
                      <div className="text-[11.5px] font-mono text-muted">
                        {txn.accountNumber}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 pb-4">
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            pageSize={PAGE_LIMIT}
            onPageChange={(next) => {
              setLoading(true);
              setPage(next);
            }}
          />
        </div>
      </section>
    </AppShell>
  );
}
