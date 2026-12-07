"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Landmark } from "lucide-react";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (!data.user) {
          router.replace("/login");
        } else if (data.user.role === "admin") {
          router.replace("/admin");
        } else {
          router.replace("/dashboard");
        }
      })
      .catch(() => {
        if (active) router.replace("/login");
      });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white gap-3">
      <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
        <Landmark className="w-6 h-6 animate-pulse" />
      </div>
      <p className="text-sm text-slate-400">Loading VaultLite Bank...</p>
    </main>
  );
}
