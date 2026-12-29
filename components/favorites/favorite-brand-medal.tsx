"use client";
import { Heart } from "lucide-react";
import Link from "next/link";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import BrandIcon from "@/components/brand-icon";
import { RANK_STYLES } from "@/lib/rank-styles";

export default function FavoriteBrandMedal({
  id,
  rank,
  name,
  slug,
  icon,
  onToggleFavorite,
  isEditMode,
}: {
  id: string;
  rank: number;
  name: string;
  slug: string;
  icon: string;
  onToggleFavorite: () => void;
  isEditMode: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !isEditMode,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      className={`group flex w-[110px] touch-manipulation select-none flex-col items-center ${
        isEditMode ? "cursor-grab active:cursor-grabbing" : ""
      } ${isDragging ? "z-20 -rotate-2 scale-[1.06]" : ""}`}
    >
      <div className="relative mb-2.5 h-[92px] w-[92px]">
        <div
          className={`absolute inset-0 rounded-full border-[3px] border-[#3C332B] bg-[#F6EFE4] transition-all duration-150 ${
            isDragging ? "shadow-[6px_8px_0_0_#3C332B]" : "group-hover:shadow-[3px_4px_0_0_#3C332B]"
          }`}
        />

        {isEditMode ? (
          <div className="absolute inset-[6px] block overflow-hidden rounded-full border-2 border-white shadow-[0_6px_14px_-4px_rgba(201,115,47,0.5)]">
            <BrandIcon name={name} icon={icon} size="w-full h-full" />
          </div>
        ) : (
          <Link
            href={`/brand/${slug}`}
            draggable={false}
            className="absolute inset-[6px] block cursor-pointer overflow-hidden rounded-full border-2 border-white shadow-[0_6px_14px_-4px_rgba(201,115,47,0.5)] transition-transform duration-200 group-hover:scale-105"
          >
            <BrandIcon name={name} icon={icon} size="w-full h-full" />
          </Link>
        )}

        <span
          className={`absolute -top-1.5 -left-1.5 flex h-6 min-w-6 items-center justify-center rounded-lg border-2 border-[#3C332B] px-1 text-xs font-black tabular-nums ${
            RANK_STYLES[rank] ?? "bg-[#F6F2EA] text-[#8A7A63]"
          }`}
        >
          {rank}
        </span>

        <button
          onClick={onToggleFavorite}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label="取消收藏"
          className="absolute -top-1 -right-1 flex h-[32px] w-[32px] cursor-pointer items-center justify-center rounded-full border border-[#E3D8C6] bg-white transition-transform duration-150 hover:scale-110 active:scale-95"
        >
          <Heart className="h-4 w-4" style={{ color: "#C9732F" }} fill="#C9732F" />
        </button>
      </div>

      {isEditMode ? (
        <span className="text-center text-sm font-medium text-[#4A3424]">{name}</span>
      ) : (
        <Link
          href={`/brand/${slug}`}
          draggable={false}
          className="cursor-pointer text-center text-sm font-medium text-[#4A3424] transition-colors group-hover:text-[#C9732F]"
        >
          {name}
        </Link>
      )}
    </div>
  );
}
