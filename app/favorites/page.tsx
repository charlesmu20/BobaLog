"use client";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Store, CupSoda } from "lucide-react";
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { useBrandSummaries } from "@/lib/hooks/useBrandSummaries";
import { useSearchIndex } from "@/lib/hooks/useSearchIndex";
import { useFavorites } from "@/lib/hooks/useFavorites";
import FavoriteBrandMedal from "@/components/favorites/favorite-brand-medal";
import FavoriteDrinkCard from "@/components/favorites/favorite-drink-card";
import LoginRequiredModal from "@/components/login-required-modal";
import { loadingGuard, errorGuard } from "@/components/async-guard";

const MAIN_CLASS = "mx-auto w-full max-w-6xl min-w-0 px-2.5 py-6 min-[760px]:px-6";

function EmptyState({ variant }: { variant: "brand" | "drink" }) {
  const copy =
    variant === "brand"
      ? {
          Icon: Store,
          title: "還沒有本命品牌",
          desc: "到品牌頁按下愛心,常喝的那家就會住進這裡。",
          cta: "去逛逛品牌",
        }
      : {
          Icon: CupSoda,
          title: "杯架還是空的",
          desc: "喝到驚為天人的那杯,按下愛心就收進來,下次不用再煩惱點什麼。",
          cta: "找杯新飲料",
        };
  const { Icon } = copy;
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border-[3px] border-dashed border-[#3C332B]/30 px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border-2 border-[#3C332B] bg-[#F6F2EA]">
        <Icon className="size-5 text-[#8A7A63]" strokeWidth={2} aria-hidden />
      </span>
      <p className="text-base font-black text-[#4A3424]">{copy.title}</p>
      <p className="max-w-xs text-sm text-[#8A7A63]">{copy.desc}</p>
      <Link
        href="/"
        className="mt-1 rounded-full border-2 border-[#3C332B] bg-[#A6C285] px-4 py-1.5 text-sm font-bold text-[#2E4019] shadow-[3px_3px_0_0_#3C332B] transition-transform hover:-translate-y-0.5"
      >
        {copy.cta}
      </Link>
    </div>
  );
}

export default function FavoritesPage() {
  return (
    <Suspense fallback={loadingGuard(MAIN_CLASS)}>
      <FavoritesPageInner />
    </Suspense>
  );
}

function FavoritesPageInner() {
  const { user, checkingAuth } = useCurrentUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<"brand" | "drink">(searchParams.get("tab") === "drink" ? "drink" : "brand");

  const { brands, brandsLoading } = useBrandSummaries();
  const { drinks, indexLoaded, loadIndex } = useSearchIndex();
  const {
    favoriteBrandSlugs,
    favoriteDrinkIds,
    favoritesLoading,
    favoritesError,
    retryFavorites,
    toggleBrandFavorite,
    toggleDrinkFavorite,
    reorderBrandFavorites,
    reorderDrinkFavorites,
  } = useFavorites(user?.uid ?? null);

  useEffect(() => {
    loadIndex();
  }, []);

  const [draftBrandOrder, setDraftBrandOrder] = useState<string[]>([]);
  const [draftDrinkOrder, setDraftDrinkOrder] = useState<string[]>([]);
  const [isEditMode, setIsEditMode] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [saveOrderError, setSaveOrderError] = useState(false);

  const activeBrandOrder = isEditMode ? draftBrandOrder : favoriteBrandSlugs;
  const activeDrinkOrder = isEditMode ? draftDrinkOrder : favoriteDrinkIds;

  function handleStartEdit() {
    setDraftBrandOrder(favoriteBrandSlugs);
    setDraftDrinkOrder(favoriteDrinkIds);
    setSaveOrderError(false);
    setIsEditMode(true);
  }

  async function handleSaveOrder() {
    setSavingOrder(true);
    setSaveOrderError(false);
    try {
      if (activeTab === "brand") {
        await reorderBrandFavorites(draftBrandOrder);
      } else {
        await reorderDrinkFavorites(draftDrinkOrder);
      }
      setIsEditMode(false);
    } catch (err) {
      console.error("儲存收藏排序失敗", err);
      setSaveOrderError(true);
    } finally {
      setSavingOrder(false);
    }
  }

  function handleCancelEdit() {
    setSaveOrderError(false);
    setIsEditMode(false);
  }

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  if (checkingAuth) return loadingGuard(MAIN_CLASS, "載入收藏中...");

  if (!user) {
    return (
      <main className={MAIN_CLASS}>
        <LoginRequiredModal open onClose={() => router.replace("/")} />
      </main>
    );
  }

  const dataLoading = brandsLoading || !indexLoaded || favoritesLoading;

  if (dataLoading) return loadingGuard(MAIN_CLASS, "載入收藏中...");

  if (favoritesError) return errorGuard(MAIN_CLASS, "收藏資料載入失敗", undefined, retryFavorites);

  const brandMap = new Map(brands.map((b) => [b.slug, b]));
  const drinkMap = new Map(drinks.map((d) => [d.id, d]));

  const orderedBrands = activeBrandOrder.map((slug) => brandMap.get(slug)).filter((b) => b !== undefined);
  const orderedDrinks = activeDrinkOrder.map((id) => drinkMap.get(id)).filter((d) => d !== undefined);
  const orderedBrandSlugs = orderedBrands.map((b) => b.slug);
  const orderedDrinkIds = orderedDrinks.map((d) => d.id);

  function handleBrandDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = orderedBrandSlugs.indexOf(String(active.id));
    const newIndex = orderedBrandSlugs.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;
    setDraftBrandOrder(arrayMove(orderedBrandSlugs, oldIndex, newIndex));
  }

  function handleDrinkDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = orderedDrinkIds.indexOf(String(active.id));
    const newIndex = orderedDrinkIds.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;
    setDraftDrinkOrder(arrayMove(orderedDrinkIds, oldIndex, newIndex));
  }

  return (
    <main className={MAIN_CLASS}>
      <div className="mt-1 mb-8 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border-[3px] border-[#3C332B] bg-[#F6EFE4] p-1">
          <button
            onClick={() => setActiveTab("brand")}
            disabled={isEditMode}
            className={`cursor-pointer rounded-full px-5 py-1.5 text-sm font-black transition-all active:scale-95 disabled:cursor-not-allowed ${
              activeTab === "brand"
                ? "bg-[#A6C285] text-[#2E4019] shadow-[3px_3px_0_0_#3C332B]"
                : "text-[#8A7A63] hover:text-[#4A3424]"
            } ${isEditMode ? "opacity-50" : ""}`}
          >
            品牌 ({favoriteBrandSlugs.length})
          </button>
          <button
            onClick={() => setActiveTab("drink")}
            disabled={isEditMode}
            className={`cursor-pointer rounded-full px-5 py-1.5 text-sm font-black transition-all active:scale-95 disabled:cursor-not-allowed ${
              activeTab === "drink"
                ? "bg-[#A6C285] text-[#2E4019] shadow-[3px_3px_0_0_#3C332B]"
                : "text-[#8A7A63] hover:text-[#4A3424]"
            } ${isEditMode ? "opacity-50" : ""}`}
          >
            飲料 ({favoriteDrinkIds.length})
          </button>
        </div>

        {isEditMode ? (
          <div className="flex items-center gap-2">
            {saveOrderError && (
              <span className="text-xs font-bold text-red-500">儲存失敗,可以再試一次</span>
            )}
            <button
              onClick={handleCancelEdit}
              disabled={savingOrder}
              className="cursor-pointer rounded-full border-2 border-[#3C332B] bg-white px-4 py-1.5 text-sm font-bold text-[#8A7A63] transition-transform hover:-translate-y-0.5 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              取消
            </button>
            <button
              onClick={handleSaveOrder}
              disabled={savingOrder}
              className="cursor-pointer rounded-full border-2 border-[#3C332B] bg-[#A6C285] px-4 py-1.5 text-sm font-bold text-[#2E4019] shadow-[3px_3px_0_0_#3C332B] transition-transform hover:-translate-y-0.5 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingOrder ? "儲存中..." : "儲存"}
            </button>
          </div>
        ) : (
          <button
            onClick={handleStartEdit}
            className="cursor-pointer rounded-full border-2 border-[#3C332B] bg-white px-4 py-1.5 text-sm font-bold text-[#4A3424] transition-transform hover:-translate-y-0.5 active:scale-95"
          >
            編輯順序
          </button>
        )}
      </div>

      {activeTab === "brand" ? (
        orderedBrands.length === 0 ? (
          <EmptyState variant="brand" />
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleBrandDragEnd}>
            <SortableContext items={orderedBrandSlugs} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-[repeat(2,110px)] justify-center gap-x-7 gap-y-10 min-[420px]:grid-cols-[repeat(3,110px)] min-[560px]:grid-cols-[repeat(4,110px)] min-[700px]:grid-cols-[repeat(5,110px)] min-[862px]:flex min-[862px]:flex-wrap min-[862px]:justify-start">
                {orderedBrands.map((b, i) => (
                  <FavoriteBrandMedal
                    key={b.slug}
                    id={b.slug}
                    rank={i + 1}
                    name={b.name}
                    slug={b.slug}
                    icon={b.icon}
                    onToggleFavorite={() => toggleBrandFavorite(b.slug)}
                    isEditMode={isEditMode}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )
      ) : orderedDrinks.length === 0 ? (
        <EmptyState variant="drink" />
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDrinkDragEnd}>
          <SortableContext items={orderedDrinkIds} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-1 gap-4 min-[560px]:grid-cols-2 min-[900px]:grid-cols-3 min-[1200px]:grid-cols-4">
              {orderedDrinks.map((d, i) => (
                <FavoriteDrinkCard
                  key={d.id}
                  id={d.id}
                  rank={i + 1}
                  name={d.name}
                  brandName={d.brandName}
                  brandSlug={d.brandSlug}
                  brandIcon={d.brandIcon}
                  drinkId={d.id}
                  onToggleFavorite={() => toggleDrinkFavorite(d.brandSlug, d.id)}
                  isEditMode={isEditMode}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </main>
  );
}
