"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  ArrowRight,
  Lock,
  Phone,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import { apiFetch, setAuthToken } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitAuth(
    targetMode: "login" | "register",
    payload: { name?: string; mobile: string; password: string }
  ) {
    setError("");
    setLoading(true);
    try {
      const endpoint =
        targetMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      // Store the JWT token for subsequent authenticated requests
      if (data.token) {
        setAuthToken(data.token);
      }
      if (data.user?.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitAuth(mode, { name, mobile, password });
  }

  const inputClass =
    "w-full h-11 pl-10 pr-3 rounded-lg border border-line bg-white text-[13.5px] text-ink placeholder:text-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500";

  const brand = (
    <span className="flex items-center gap-2.5">
      <span className="w-9 h-9 rounded-[10px] bg-gradient-to-br from-teal-400 to-emerald-500 text-white flex items-center justify-center">
        <svg
          viewBox="0 0 24 24"
          className="w-[18px] h-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 21h18" />
          <path d="M5 21V9l7-5 7 5v12" />
          <path d="M9 21v-6h6v6" />
        </svg>
      </span>
      <span className="leading-tight text-left">
        <span className="block text-[15px] font-semibold tracking-tight text-ink">
          VaultLite
        </span>
        <span className="block text-[11px] text-muted">Mini Digital Bank</span>
      </span>
    </span>
  );

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[430px_1fr]">
      {/* Dark brand panel (desktop) */}
      <aside className="hidden lg:flex flex-col justify-between bg-gradient-to-b from-[#0b1c2b] to-[#091622] text-white p-10">
        <span className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-[11px] bg-gradient-to-br from-teal-400 to-emerald-500 text-white flex items-center justify-center">
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 21h18" />
              <path d="M5 21V9l7-5 7 5v12" />
              <path d="M9 21v-6h6v6" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="block text-[16px] font-semibold tracking-tight">
              VaultLite
            </span>
            <span className="block text-[11px] text-[#7e93a3]">
              Mini Digital Bank
            </span>
          </span>
        </span>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-teal-300/80">
            Personal + admin banking
          </p>
          <h1 className="mt-3 text-[30px] font-semibold leading-[1.15] tracking-tight">
            A calmer way to
            <br />
            run your money.
          </h1>
          <p className="mt-3 max-w-[300px] text-[12.5px] leading-relaxed text-[#8ca3b3]">
            Balance, passbook, KYC uploads and role-based admin controls — all in
            one clean workspace.
          </p>

          <ul className="mt-8 space-y-3 text-[12.5px] text-[#a9bccb]">
            <li className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 text-teal-300 shrink-0" />
              HMAC-signed httpOnly sessions
            </li>
            <li className="flex items-center gap-3">
              <ArrowLeftRight className="w-4 h-4 text-teal-300 shrink-0" />
              200 seeded passbook transactions
            </li>
            <li className="flex items-center gap-3">
              <Lock className="w-4 h-4 text-teal-300 shrink-0" />
              Server-enforced admin authorization
            </li>
            <li className="flex items-center gap-3">
              <Wallet className="w-4 h-4 text-teal-300 shrink-0" />
              Strict no-negative-balance guard
            </li>
          </ul>
        </div>

        <p className="text-[11px] text-[#5f7383]">
          Demo environment · no real money is involved
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[430px]">
          <div className="lg:hidden flex justify-center mb-7">{brand}</div>

          <div className="bg-white border border-line rounded-xl shadow-sm p-6 sm:p-7">
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#f3f5f2] rounded-lg mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={`h-9 rounded-md text-[13px] font-semibold transition ${
                  mode === "login"
                    ? "bg-white text-ink shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
                className={`h-9 rounded-md text-[13px] font-semibold transition ${
                  mode === "register"
                    ? "bg-white text-ink shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
              >
                New User
              </button>
            </div>

            <div className="mb-5">
              <h1 className="text-[20px] font-semibold tracking-tight text-ink">
                {mode === "login" ? "Welcome back" : "Create your account"}
              </h1>
              <p className="mt-1 text-[12.5px] text-muted">
                {mode === "login"
                  ? "Sign in to view your balance and passbook."
                  : "Register with your mobile number to get started."}
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <div>
                  <label className="block text-[12px] font-semibold text-[#3f4954] mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#98a2b3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Aarav Kulkarni"
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[12px] font-semibold text-[#3f4954] mb-1.5">
                  Mobile Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#98a2b3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="10-digit mobile number"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#3f4954] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#98a2b3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className={inputClass}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                {loading
                  ? "Please wait..."
                  : mode === "login"
                    ? "Sign In"
                    : "Create Account"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-line">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5 mb-2.5">
                <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
                Quick demo logins
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    submitAuth("login", {
                      mobile: "9876543210",
                      password: "user123",
                    })
                  }
                  className="text-left rounded-lg border border-line px-3 py-2.5 hover:border-brand-300 hover:bg-brand-50/50 transition"
                >
                  <span className="block text-[12px] font-semibold text-ink">
                    Customer Demo
                  </span>
                  <span className="block text-[11px] text-muted font-mono mt-0.5">
                    9876543210 / user123
                  </span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    submitAuth("login", {
                      mobile: "9999999999",
                      password: "admin123",
                    })
                  }
                  className="text-left rounded-lg border border-line px-3 py-2.5 hover:border-brand-300 hover:bg-brand-50/50 transition"
                >
                  <span className="block text-[12px] font-semibold text-ink">
                    Admin Demo
                  </span>
                  <span className="block text-[11px] text-muted font-mono mt-0.5">
                    9999999999 / admin123
                  </span>
                </button>
              </div>
            </div>
          </div>

          <p className="mt-5 text-center text-[11.5px] text-muted">
            Secured with HMAC-signed httpOnly session cookies.
          </p>
        </div>
      </main>
    </div>
  );
}
