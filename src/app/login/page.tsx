"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Landmark,
  Lock,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";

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
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      if (data.user?.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
      router.refresh();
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

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[430px]">
        <div className="flex items-center justify-center gap-2.5 mb-7">
          <span className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center shadow-sm">
            <Landmark className="w-5 h-5" />
          </span>
          <span className="leading-tight text-left">
            <span className="block text-[17px] font-semibold tracking-tight text-ink">
              VaultLite
            </span>
            <span className="block text-[11px] text-muted">
              Mini Digital Bank
            </span>
          </span>
        </div>

        <div className="bg-white border border-line rounded-2xl shadow-sm p-6 sm:p-7">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#f3f5f7] rounded-lg mb-6">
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
    </div>
  );
}
