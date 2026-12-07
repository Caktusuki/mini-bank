"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Landmark } from "lucide-react";
import { apiJson } from "@/lib/api-client";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    apiJson("/api/auth/me")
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
    <main className="min-h-screen flex flex-col items-center justify-center bg-canvas text-ink gap-3">
      <div className="w-11 h-11 rounded-xl bg-brand-600 text-white flex items-center justify-center shadow-sm">
        <Landmark className="w-5 h-5 animate-pulse" />
      </div>
      <p className="text-[13px] text-muted">Loading VaultLite...</p>
    </main>
  );
}
