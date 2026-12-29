"use client";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { useFavorites, useBrandFavoriteCount } from "@/lib/hooks/useFavorites";
import { useBrandRatings } from "@/lib/hooks/useRating";
import { useBrandSummaries } from "@/lib/hooks/useBrandSummaries";
import { useBrandComments } from "@/lib/hooks/useBrandComments";
import type { Brand, Drink } from "@/lib/brands";
import BrandMenuHeader from "@/components/brand-menu/brand-menu-header";
import MenuSearchInput from "@/components/brand-menu/menu-search-input";
import BrandMenuTabs from "@/components/brand-menu/brand-menu-tabs";
import BrandMenuList from "@/components/brand-menu/brand-menu-list";
import BrandMenuViewTabs from "@/components/brand-menu/brand-menu-view-tabs";
import BrandCommentsList from "@/components/brand-menu/brand-comments-list";
import LoginRequiredModal from "@/components/login-required-modal";
import ReportModal from "@/components/report/report-modal";
import SuccessToast from "@/components/ui/success-toast";
import { useSuccessToast } from "@/lib/hooks/useSuccessToast";
import { requireLogin } from "@/lib/login-guard";
import { useFavoriteToggle } from "@/lib/hooks/useFavoriteToggle";

const MAIN_CLASS = "w-full min-w-0 max-w-6xl mx-auto px-2.5 py-6 min-h-screen min-[760px]:px-6";

function groupByCategory(drinks: Drink[]) {
  return drinks.reduce((acc, drink) => {
    const key = drink.category ?? "其他";
    if (!acc[key]) acc[key] = [];
    acc[key].push(drink);
    return acc;
  }, {} as Record<string, Drink[]>);
}

export default function BrandMenuPageClient({ brand, slug }: { brand: Brand; slug: string }) {
  const { user } = useCurrentUser();
  const { isBrandFavorited, isDrinkFavorited, toggleBrandFavorite, toggleDrinkFavorite } = useFavorites(user?.uid ?? null);
  const brandFavoriteCount = useBrandFavoriteCount(slug);
  const ratingsByDrink = useBrandRatings(slug);
  const { brands: brandSummaries } = useBrandSummaries();
  const { comments: brandComments, commentsError: brandCommentsError } = useBrandComments(slug);

  const [view, setView] = useState<"menu" | "comments">("menu");
  const [search, setSearch] = useState("");
  const [highlightedCategory, setHighlightedCategory] = useState<string | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const observerRef = useRef<IntersectionObserver | null>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { toast, showToast } = useSuccessToast();
  const toggleFavoriteWithToast = useFavoriteToggle(user, () => setShowLoginModal(true), showToast);

  useEffect(() => {
    return () => {
      observerRef.current?.disconnect();
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const allCategories = useMemo(() => {
    const seen = new Set<string>();
    for (const d of brand.drinks) {
      seen.add(d.category ?? "其他");
    }
    return Array.from(seen);
  }, [brand.drinks]);
  const filteredDrinks = useMemo(() => {
    const keyword = search.trim();
    return keyword ? brand.drinks.filter((d) => d.name.includes(keyword)) : brand.drinks;
  }, [brand.drinks, search]);
  const groupedFiltered = useMemo(() => groupByCategory(filteredDrinks), [filteredDrinks]);
  const registerSectionRef = useCallback((category: string, el: HTMLDivElement | null) => {
    sectionRefs.current[category] = el;
  }, []);

  const handleToggleBrandFavorite = () => {
    toggleFavoriteWithToast(isBrandFavorited(slug), () => toggleBrandFavorite(slug));
  };
  const handleOpenReport = () => {
    if (!requireLogin(user, () => setShowLoginModal(true))) return;
    setShowReportModal(true);
  };
  const handleToggleDrinkFavorite = (drinkId: string) => {
    toggleFavoriteWithToast(isDrinkFavorited(slug, drinkId), () => toggleDrinkFavorite(slug, drinkId));
  };

  const scrollToCategory = (category: string) => {
   const el = sectionRefs.current[category];
   if (!el) return;
   el.scrollIntoView({ behavior: "smooth", block: "start" });
   observerRef.current?.disconnect();
   const observer = new IntersectionObserver(
     (entries) => {
       if (entries[0].isIntersecting) {
         if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
         setHighlightedCategory(category);
         highlightTimerRef.current = setTimeout(() => setHighlightedCategory(null), 600);
         observer.disconnect();
       }
     },
     { threshold: 0.5 }
   );
   observer.observe(el);
   observerRef.current = observer;
  };

  return (
    <main className={MAIN_CLASS}>
      <LoginRequiredModal open={showLoginModal} onClose={() => setShowLoginModal(false)} />
      <BrandMenuHeader
        brand={brand}
        isFavorite={isBrandFavorited(slug)}
        favoriteCount={brandFavoriteCount}
        onToggleFavorite={handleToggleBrandFavorite}
        onReport={handleOpenReport}
      />
      <BrandMenuViewTabs view={view} onChange={setView} commentCount={brandComments.length} />

      {view === "menu" ? (
        <>
          <div className="mb-5">
            <MenuSearchInput value={search} onChange={setSearch} placeholder="搜尋這個品牌的飲料..." />
          </div>
          <BrandMenuTabs categories={allCategories} onSelect={scrollToCategory} />
          <BrandMenuList
            brandSlug={slug}
            grouped={groupedFiltered}
            isDrinkFavorited={(drinkId) => isDrinkFavorited(slug, drinkId)}
            onToggleFavoriteDrink={handleToggleDrinkFavorite}
            ratingsByDrink={ratingsByDrink}
            registerSectionRef={registerSectionRef}
            highlightedCategory={highlightedCategory}
            addOns={brand.addOns}
          />
        </>
      ) : (
        <BrandCommentsList
          brandSlug={slug}
          comments={brandComments}
          commentsError={brandCommentsError}
          drinks={brand.drinks}
        />
      )}

      <SuccessToast message={toast} />

      <ReportModal
        open={showReportModal}
        onClose={() => setShowReportModal(false)}
        uid={user?.uid ?? ""}
        brands={brandSummaries}
        defaultBrandSlug={slug}
        onSuccess={showToast}
      />
    </main>
  );
}
