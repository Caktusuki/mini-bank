"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  FileText,
  PlusCircle,
  Save,
  ShieldAlert,
  Trash2,
  Upload,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCurrency } from "@/lib/format";
import {
  MAX_UPLOAD_BYTES,
  type BankAccount,
  type SessionUser,
} from "@/lib/types";

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [account, setAccount] = useState<BankAccount | null>(null);
  const [backendMode, setBackendMode] = useState("local-json");
  const [loading, setLoading] = useState(true);

  // Create / Edit fields
  const [holderName, setHolderName] = useState("");
  const [mobile, setMobile] = useState("");
  const [initialDeposit, setInitialDeposit] = useState("1000");

  // Upload state
  const [idProofUrl, setIdProofUrl] = useState<string | null>(null);
  const [idProofName, setIdProofName] = useState<string | null>(null);
  const [idProofType, setIdProofType] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Feedback
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  // Duplicate check demo section
  const [dupMobile, setDupMobile] = useState("9876543210");
  const [dupHolder, setDupHolder] = useState("Duplicate Test User");
  const [dupResult, setDupResult] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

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
        if (data.account) {
          setHolderName(data.account.holderName);
          setMobile(data.account.mobile);
          setIdProofUrl(data.account.idProofUrl);
          setIdProofName(data.account.idProofName);
          setIdProofType(data.account.idProofType);
          setDupMobile(data.account.mobile);
        } else {
          setHolderName(data.user.name);
          setMobile(data.user.mobile);
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setSuccess("");

    // Client-side validation for Trap 5 (2MB + PDF/JPG only)
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("File too large: Maximum allowed ID proof size is 2 MB.");
      e.target.value = "";
      return;
    }
    const lowerName = file.name.toLowerCase();
    const validExt =
      lowerName.endsWith(".pdf") ||
      lowerName.endsWith(".jpg") ||
      lowerName.endsWith(".jpeg");
    if (!validExt) {
      setError("Invalid file format: Only PDF and JPG/JPEG ID proofs are allowed.");
      e.target.value = "";
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed.");
        return;
      }
      setIdProofUrl(data.url);
      setIdProofName(data.fileName);
      setIdProofType(data.mimeType);

      // If account already exists, immediately save the uploaded KYC URL to the account
      if (account) {
        const patchRes = await fetch(`/api/accounts/${account.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idProofUrl: data.url,
            idProofName: data.fileName,
            idProofType: data.mimeType,
          }),
        });
        const patchData = await patchRes.json();
        if (patchRes.ok) {
          setAccount(patchData.account);
        }
      }
      setSuccess(`Uploaded ID proof "${data.fileName}" successfully.`);
    } catch {
      setError("Upload failed due to a network error.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveAccount(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      if (!account) {
        const res = await fetch("/api/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            holderName,
            mobile,
            initialDeposit: Number(initialDeposit || 0),
            idProofUrl,
            idProofName,
            idProofType,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not create account.");
          return;
        }
        setAccount(data.account);
        setSuccess(
          `Bank account ${data.account.accountNumber} created successfully!`
        );
      } else {
        const res = await fetch(`/api/accounts/${account.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            holderName,
            idProofUrl,
            idProofName,
            idProofType,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not update account.");
          return;
        }
        setAccount(data.account);
        setSuccess("Account details updated successfully.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    if (!account) return;
    setError("");
    setSuccess("");
    const res = await fetch(`/api/accounts/${account.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Cannot delete account.");
      return;
    }
    setAccount(null);
    setSuccess("Account deleted.");
  }

  async function handleDuplicateTest(e: FormEvent) {
    e.preventDefault();
    setDupResult(null);
    const res = await fetch("/api/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        holderName: dupHolder,
        mobile: dupMobile,
        initialDeposit: 500,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setDupResult({ ok: false, msg: data.error || "Blocked" });
    } else {
      setDupResult({
        ok: true,
        msg: `Created ${data.account.accountNumber}`,
      });
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar user={null} />
        <div className="max-w-4xl mx-auto p-6 text-sm text-slate-500">
          Loading account settings...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar user={user} backendMode={backendMode} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {account
                  ? "Edit Bank Account & KYC ID Proof"
                  : "Create New Bank Account"}
              </h1>
              <p className="text-xs text-slate-500">
                {account
                  ? `Account ${account.accountNumber} • Current Balance: ${formatCurrency(
                      account.balance
                    )}`
                  : "Only 1 account is permitted per mobile number."}
              </p>
            </div>
            {account && <StatusBadge status={account.status} />}
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
              {error}
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSaveAccount} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Account Holder Name
                </label>
                <input
                  type="text"
                  required
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mobile Number (Unique per Account)
                </label>
                <input
                  type="tel"
                  required
                  disabled={Boolean(account)}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {!account && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Opening Deposit (₹, must be ≥ 0)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={initialDeposit}
                  onChange={(e) => setInitialDeposit(e.target.value)}
                  className="w-full sm:w-64 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}

            {/* Trap 5: KYC ID Proof Upload (Max 2 MB, PDF/JPG only) */}
            <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Upload className="w-4 h-4 text-emerald-600" />
                    KYC ID Proof Upload
                  </h2>
                  <p className="text-xs text-slate-500">
                    Strict rules: <strong>Max 2 MB</strong> •{" "}
                    <strong>PDF or JPG/JPEG only</strong>
                  </p>
                </div>
                {idProofUrl && (
                  <a
                    href={idProofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-semibold hover:bg-emerald-200"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {idProofName || "View Uploaded ID"}
                  </a>
                )}
              </div>

              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                disabled={uploading}
                onChange={handleFileChange}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-900 file:text-white hover:file:bg-slate-800"
              />
              {uploading && (
                <p className="text-xs text-emerald-700 font-medium">
                  Validating & uploading ID proof...
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="submit"
                disabled={saving || uploading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {account ? (
                  <>
                    <Save className="w-4 h-4" />
                    Save Changes
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4" />
                    Create Account
                  </>
                )}
              </button>

              {account && (
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Account (₹0 balance only)
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Trap 1 Tester: Duplicate Mobile Check */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Duplicate Mobile Guard (1 Account / Mobile)
              </h2>
              <p className="text-xs text-slate-500">
                Test creating another bank account with an existing mobile
                number (e.g. <span className="font-mono">9876543210</span>) to
                verify the duplicate block.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleDuplicateTest}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Holder Name
              </label>
              <input
                type="text"
                required
                value={dupHolder}
                onChange={(e) => setDupHolder(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mobile Number
              </label>
              <input
                type="tel"
                required
                value={dupMobile}
                onChange={(e) => setDupMobile(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
            >
              Attempt Duplicate Create
            </button>
          </form>

          {dupResult && (
            <div
              className={`p-3 rounded-xl text-sm font-medium border ${
                dupResult.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              }`}
            >
              {dupResult.msg}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
