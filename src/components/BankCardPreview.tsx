interface BankCardPreviewProps {
  holder?: string | null;
  accountNumber?: string | null;
}

export function BankCardPreview({ holder, accountNumber }: BankCardPreviewProps) {
  const digits = (accountNumber ?? "").replace(/\D/g, "");
  const last4 = digits.slice(-4).padStart(4, "0");

  return (
    <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#0c2236] via-[#102c42] to-[#0d3a45] p-5 sm:p-6 min-h-[228px] flex flex-col justify-between text-white">
      <div className="absolute -right-14 -top-20 w-56 h-56 rounded-full bg-[#1c5560]/40" />
      <div className="absolute -right-2 top-8 w-24 h-24 rounded-full bg-[#1a4b5b]/40" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/20 to-transparent" />

      <div className="relative flex items-start justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55">
          Preview card
        </span>
        <span className="flex gap-1">
          <span className="w-2.5 h-6 rounded-full bg-[#f97316]/90" />
          <span className="w-2.5 h-6 rounded-full bg-[#fb923c]/70 -ml-1.5" />
        </span>
      </div>

      <div className="relative mt-10">
        <p className="font-mono text-[15px] tracking-[0.25em] text-white/85">
          •••• •••• •••• {last4}
        </p>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-[9px] uppercase tracking-[0.14em] text-white/45">
              Account holder
            </p>
            <p className="text-[12.5px] font-semibold uppercase tracking-wide text-white">
              {holder || "Not opened yet"}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold tracking-tight text-white/85">
              VaultLite
            </p>
            <p className="text-[9px] uppercase tracking-[0.14em] text-white/40">
              Mini bank
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
