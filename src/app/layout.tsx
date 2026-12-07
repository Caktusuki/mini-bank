import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VaultLite — Mini Digital Bank",
  description:
    "Digital banking app with passbook ledger, KYC ID upload, role-based admin controls, and strict transaction safeguards.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
