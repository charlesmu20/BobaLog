"use client";
import { useEffect, useRef, useState } from "react";

export default function BrandMenuTabs({
  categories,
  onSelect,
}: {
  categories: string[];
  onSelect: (category: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollState();
    const resizeObserver = new ResizeObserver(updateScrollState);
    resizeObserver.observe(el);
    el.addEventListener("scroll", updateScrollState);
    return () => {
      resizeObserver.disconnect();
      el.removeEventListener("scroll", updateScrollState);
    };
  }, [categories]);

  const showMask = canScrollLeft || canScrollRight;
  const leftStop = canScrollLeft ? "transparent, black 20px" : "black";
  const rightStop = canScrollRight ? "black calc(100% - 20px), transparent" : "black";
  const maskImage = `linear-gradient(to right, ${leftStop}, ${rightStop})`;

  return (
    <div
      ref={scrollRef}
      className="flex gap-2 mb-4 overflow-x-auto flex-nowrap [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      style={showMask ? { WebkitMaskImage: maskImage, maskImage } : undefined}
    >
      {categories.map((category) => (
        <button
          key={category}
          onClick={() => onSelect(category)}
          className="flex-shrink-0 text-xs px-4 py-1.5 rounded-full bg-[#F6F2EA] border-2 border-[#3C332B] text-[#3C332B] transition-colors cursor-pointer hover:bg-[#A6C285] active:bg-[#95B374]"
        >
          {category}
        </button>
      ))}
    </div>
  );
}
