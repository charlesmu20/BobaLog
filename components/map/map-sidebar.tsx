"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { Search, SlidersHorizontal, ChevronDown } from "lucide-react";
import type { PlaceResult, MapFilters } from "@/lib/map/mapTypes";
import { STICKER_CARD_BASE } from "@/lib/sticker-card";
import OpenStatusBadge from "@/components/map/open-status-badge";
import { ClearInputButton } from "@/components/ui/clear-input-button";
import { useClickOutside } from "@/lib/hooks/useClickOutside";
import { PILL_BUTTON_BASE } from "@/lib/pill-button";

export default function MapSidebar({
  places,
  selectedId,
  onSelect,
  searchQuery,
  onSearch,
  filters,
  onFiltersChange,
  isOpen,
  onToggle,
}: {
  places: PlaceResult[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  searchQuery: string;
  onSearch: (query: string) => void;
  filters: MapFilters;
  onFiltersChange: (filters: MapFilters) => void;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const [inputValue, setInputValue] = useState(searchQuery);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const hasActiveFilter = filters.onlyOpen || filters.onlyWithBrand;

  useClickOutside(filterRef, () => setFilterOpen(false));

  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectedId) return;
    const el = listRef.current?.querySelector(`[data-place-id="${CSS.escape(selectedId)}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  return (
    <div className="flex w-full flex-shrink-0 flex-col bg-white border-b-[3px] border-[#3C332B] min-[760px]:h-full min-[760px]:w-[220px] min-[760px]:border-b-0 min-[760px]:border-r-[3px]">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSearch(inputValue.trim());
        }}
        className="p-3 border-b border-[#E3D8C6] flex items-center gap-1.5"
      >
        <button
          type="submit"
          aria-label="搜尋"
          className="text-[#8A7A63] flex-shrink-0 cursor-pointer hover:text-[#C9732F] transition-colors"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
        <input
          value={inputValue}
          onChange={(e) => {
            const next = e.target.value;
            setInputValue(next);
            if (next.trim() === "") onSearch("");
          }}
          placeholder="搜尋店名(例如:50嵐)"
          className="flex-1 min-w-0 text-xs outline-none placeholder:text-[#C2B9A8] text-[#4A3424]"
        />
        {inputValue && (
          <ClearInputButton
            onClick={() => {
              setInputValue("");
              onSearch("");
            }}
            label="清除搜尋"
            size="sm"
          />
        )}

        <div ref={filterRef} className="relative flex-shrink-0">
          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            aria-label="篩選"
            className={`flex-shrink-0 cursor-pointer transition-colors ${
              hasActiveFilter ? "text-[#C9732F]" : "text-[#8A7A63] hover:text-[#C9732F]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          {filterOpen && (
            <div
              className={`absolute right-0 top-6 z-10 w-40 ${STICKER_CARD_BASE} shadow-[4px_4px_0_0_#3C332B] p-2`}
              style={{ transformOrigin: "top right", animation: "infowindow-pop 0.15s ease-out" }}
            >
              <label className="flex items-center gap-2 px-1 py-1.5 text-xs text-[#4A3424] cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.onlyOpen}
                  onChange={(e) => onFiltersChange({ ...filters, onlyOpen: e.target.checked })}
                  className="accent-[#C9732F] cursor-pointer"
                />
                只看營業中
              </label>
              <label className="flex items-center gap-2 px-1 py-1.5 text-xs text-[#4A3424] cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.onlyWithBrand}
                  onChange={(e) => onFiltersChange({ ...filters, onlyWithBrand: e.target.checked })}
                  className="accent-[#C9732F] cursor-pointer"
                />
                只看已收錄品牌
              </label>
            </div>
          )}
        </div>
      </form>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className={`${PILL_BUTTON_BASE} mx-3 mt-3 mb-2 w-[calc(100%-1.5rem)] justify-center min-[760px]:hidden`}
      >
        {searchQuery ? `「${searchQuery}」的搜尋結果` : "店家清單"}
        {places.length > 0 && ` (${places.length})`}
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      <p className="hidden p-3 border-b border-[#E3D8C6] text-xs font-medium text-[#4A3424] min-[760px]:block">
        {searchQuery ? `「${searchQuery}」的搜尋結果` : "附近店家"}
        {places.length > 0 && ` (${places.length})`}
      </p>
      <div
        ref={listRef}
        className={`${isOpen ? "" : "hidden"} max-h-[180px] overflow-y-auto p-2 min-[760px]:block min-[760px]:max-h-none min-[760px]:flex-1 min-[760px]:min-h-0`}
      >
        {places.length === 0 && (
          <p className="text-xs text-[#8A7A63] px-2 py-3">
            {hasActiveFilter
              ? "沒有符合篩選條件的店家"
              : searchQuery
              ? "附近沒有找到符合的店家"
              : "正在幫你找附近的手搖飲..."}
          </p>
        )}
        {places.map((place) => (
          <button
            key={place.id}
            data-place-id={place.id}
            onClick={() => onSelect(place.id)}
            className={`w-full cursor-pointer text-left flex items-center gap-2 p-2 rounded-lg mb-1 transition-colors ${
              selectedId === place.id ? "bg-[#FAEEDA] border-2 border-[#C9732F]" : "hover:bg-[#F6EFE4] border-2 border-transparent"
            }`}
          >
            {place.brand ? (
              <div className="relative w-6 h-6 shrink-0 overflow-hidden rounded-full">
                <Image src={place.brand.icon} alt={place.brand.name} fill sizes="24px" className="object-cover" />
              </div>
            ) : (
              <div className="w-6 h-6 rounded-full bg-[#A8A29E] flex-shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#4A3424] truncate">{place.name}</p>
              <div className="flex items-center gap-1.5 text-[10px]">
                <span className="text-[#8A7A63]">{place.distance}m</span>
                <OpenStatusBadge isClosed={place.isClosed} isOpenNow={place.isOpenNow} />
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
