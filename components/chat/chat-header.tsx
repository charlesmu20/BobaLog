"use client";
import { X, Sparkles, RotateCcw } from "lucide-react";

export default function ChatHeader({ onClose, onReset }: { onClose: () => void; onReset: () => void }) {
  return (
    <div className="flex items-center gap-2.5 bg-gradient-to-r from-[#D98A44] to-[#B2612A] p-4">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/20">
        <Sparkles className="size-4 text-white" />
      </div>
      <div className="flex-1">
        <p className="font-bold text-white">BobaLog小幫手</p>
        <p className="text-xs text-white/70">記一筆,或是找飲料喝,跟我說就好</p>
      </div>
      <button
        onClick={onReset}
        aria-label="重新整理對話"
        title="重新整理對話"
        className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/20 text-white transition-colors hover:bg-white/30"
      >
        <RotateCcw className="size-4" />
      </button>
      <button
        onClick={onClose}
        aria-label="關閉"
        className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/20 text-white transition-colors hover:bg-white/30"
      >
        <X className="size-5" />
      </button>
    </div>
  );
}
