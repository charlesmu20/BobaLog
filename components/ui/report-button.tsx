"use client";
import { Flag } from "lucide-react";

export function ReportButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className="ml-auto h-9 shrink-0 cursor-pointer rounded-full border-[3px] border-[#3C332B] bg-[#F6F2EA] flex items-center gap-1.5 px-3 transition-transform hover:-translate-y-0.5"
    >
      <Flag className="w-4 h-4 shrink-0" style={{ color: "#3C332B" }} />
      <span className="whitespace-nowrap text-xs font-bold text-[#3C332B]">{label}</span>
    </button>
  );
}
