"use client";
import { X } from "lucide-react";

const SIZE_CLASSES = {
  sm: { button: "h-5 w-5", icon: "w-3 h-3" },
  md: { button: "h-6 w-6", icon: "h-3.5 w-3.5" },
} as const;

export function ClearInputButton({
  onClick,
  label = "清除",
  size = "md",
  className = "",
}: {
  onClick: () => void;
  label?: string;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}) {
  const { button, icon } = SIZE_CLASSES[size];
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseDown={(e) => e.preventDefault()}
      aria-label={label}
      className={`flex ${button} shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#3C332B] text-[#F6F2EA] transition-colors hover:bg-[#A6C285] hover:text-[#3C332B] ${className}`}
    >
      <X className={icon} aria-hidden="true" />
    </button>
  );
}
