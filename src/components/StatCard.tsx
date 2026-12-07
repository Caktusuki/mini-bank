import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type Tint = "teal" | "violet" | "amber" | "rose";

const TINTS: Record<Tint, { tile: string; chip: string }> = {
  teal: {
    tile: "bg-[#e5f6f2] text-[#0f766e]",
    chip: "bg-[#e5f6f2] text-[#0f766e]",
  },
  violet: {
    tile: "bg-[#eeecfd] text-[#6d5ce7]",
    chip: "bg-[#eeecfd] text-[#6d5ce7]",
  },
  amber: {
    tile: "bg-[#fdf4e5] text-[#b7791f]",
    chip: "bg-[#fdf4e5] text-[#b7791f]",
  },
  rose: {
    tile: "bg-[#fdecec] text-[#c24141]",
    chip: "bg-[#fdecec] text-[#c24141]",
  },
};

interface StatCardProps {
  icon: LucideIcon;
  tint?: Tint;
  label: string;
  value: ReactNode;
  chip?: string;
}

export function StatCard({
  icon: Icon,
  tint = "teal",
  label,
  value,
  chip,
}: StatCardProps) {
  const colors = TINTS[tint];
  return (
    <div className="bg-white border border-line rounded-xl p-4 sm:p-5 flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <span
          className={`w-9 h-9 rounded-[10px] flex items-center justify-center ${colors.tile}`}
        >
          <Icon className="w-[17px] h-[17px]" strokeWidth={1.9} />
        </span>
        {chip && (
          <span
            className={`rounded-md px-2 py-1 text-[10px] font-semibold ${colors.chip}`}
          >
            {chip}
          </span>
        )}
      </div>
      <p className="mt-4 text-[21px] sm:text-[23px] font-semibold tracking-tight text-ink leading-none">
        {value}
      </p>
      <p className="mt-1.5 text-[11.5px] text-muted">{label}</p>
    </div>
  );
}
