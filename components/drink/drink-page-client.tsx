"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import { FavoriteHeartButton } from "@/components/ui/favorite-heart-button";
import { ReportButton } from "@/components/ui/report-button";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { useFavorites, useDrinkFavoriteCount } from "@/lib/hooks/useFavorites";
import { useRatings } from "@/lib/hooks/useRating";
import { useComments, editComment, deleteComment } from "@/lib/hooks/useComments";
import { useSuccessToast } from "@/lib/hooks/useSuccessToast";
import { useBrandSummaries } from "@/lib/hooks/useBrandSummaries";
import RatingStars, { StaticStars } from "@/components/drink/rating-stars";
import CommentSection from "@/components/drink/comment-section";
import LoginRequiredModal from "@/components/login-required-modal";
import ReportModal from "@/components/report/report-modal";
import SuccessToast from "@/components/ui/success-toast";
import { requireLogin } from "@/lib/login-guard";
import { useFavoriteToggle } from "@/lib/hooks/useFavoriteToggle";
import type { Brand, Drink } from "@/lib/brands";

const MAIN_CLASS = "w-full min-w-0 max-w-6xl mx-auto px-2.5 py-6 min-h-screen min-[760px]:px-6";

export default function DrinkPageClient({
  brand,
  drink,
  slug,
  drinkId,
}: {
  brand: Brand;
  drink: Drink;
  slug: string;
  drinkId: string;
}) {
  const { user } = useCurrentUser();
  const { average, count, myRating, ratingsError, submitRating, clearRating } = useRatings(slug, drinkId, user?.uid ?? null);
  const { comments, commentsError, submitComment } = useComments(slug, drinkId, user?.uid ?? null);
  const { isDrinkFavorited, toggleDrinkFavorite } = useFavorites(user?.uid ?? null);
  const drinkFavoriteCount = useDrinkFavoriteCount(drinkId);
  const { toast, showToast } = useSuccessToast();
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const { brands: brandSummaries } = useBrandSummaries();
  const toggleFavoriteWithToast = useFavoriteToggle(user, () => setShowLoginModal(true), showToast);

  const sameSizePrice = drink.prices.M === drink.prices.L;

  const handleRate = (rating: number) => {
    if (!requireLogin(user, () => setShowLoginModal(true))) return;
    if (rating === myRating) {
      clearRating();
      return;
    }
    submitRating(rating);
  };

  const handleSubmitComment = (text: string) => {
    submitComment(user?.displayName ?? "匿名", user?.photoURL ?? null, text);
  };

  const handleEditComment = (commentId: string, text: string) => {
    editComment(commentId, text);
  };

  const handleDeleteComment = (commentId: string) => {
    deleteComment(commentId);
  };

  const handleToggleFavorite = () => {
    toggleFavoriteWithToast(isDrinkFavorited(slug, drinkId), () => toggleDrinkFavorite(slug, drinkId));
  };

  const handleOpenReport = () => {
    if (!requireLogin(user, () => setShowLoginModal(true))) return;
    setShowReportModal(true);
  };

  return (
    <main className={MAIN_CLASS}>
      <LoginRequiredModal open={showLoginModal} onClose={() => setShowLoginModal(false)} />

      <Link
        href={`/brand/${slug}`}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#3C332B] bg-[#F6F2EA] border-[3px] border-[#3C332B] rounded-full px-3.5 py-1.5 mb-6 shadow-[3px_3px_0_0_#3C332B] transition-all hover:bg-[#A6C285] hover:-translate-y-0.5 hover:shadow-[4px_4px_0_0_#3C332B]"
      >
        <ArrowLeft className="w-4 h-4" />
        返回菜單
      </Link>

      <section
        aria-label={drink.name}
        className="rounded-2xl border-[3px] border-[#3C332B] bg-[#F6F2EA] p-4 shadow-[4px_4px_0_0_#3C332B] md:p-5"
      >
        <div className="grid gap-4 md:grid-cols-[1fr_15rem] md:gap-5">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="relative w-10 h-10 shrink-0 overflow-hidden rounded-md border-2 border-[#3C332B]">
                <Image src={brand.icon} alt={brand.name} fill sizes="40px" className="object-cover" />
              </div>
              <span className="text-sm font-bold text-[#6B5D4F]">{brand.name}</span>
              <ReportButton onClick={handleOpenReport} label="回報問題" />
            </div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black leading-tight text-[#3C332B]">{drink.name}</h1>
              <FavoriteHeartButton
                isFavorited={isDrinkFavorited(slug, drinkId)}
                count={drinkFavoriteCount}
                onClick={handleToggleFavorite}
                ariaLabel={isDrinkFavorited(slug, drinkId) ? "取消收藏這杯飲料" : "收藏這杯飲料"}
              />
            </div>
            <ul aria-label="價格" className="flex flex-wrap gap-2">
              {sameSizePrice ? (
                <li className="inline-flex items-baseline gap-1.5 rounded-full border-2 border-[#3C332B] bg-white px-3 py-1 text-sm font-bold text-[#3C332B]">
                  ${drink.prices.M}
                </li>
              ) : (
                <>
                  <li className="inline-flex items-baseline gap-1.5 rounded-full border-2 border-[#3C332B] bg-white px-3 py-1 text-sm font-bold text-[#3C332B]">
                    <span className="text-xs font-medium text-[#9A8B7A]">M</span>${drink.prices.M}
                  </li>
                  <li className="inline-flex items-baseline gap-1.5 rounded-full border-2 border-[#3C332B] bg-white px-3 py-1 text-sm font-bold text-[#3C332B]">
                    <span className="text-xs font-medium text-[#9A8B7A]">L</span>${drink.prices.L}
                  </li>
                </>
              )}
            </ul>
            {drink.note && <p className="mt-auto text-sm leading-relaxed text-[#6B5D4F]">{drink.note}</p>}
          </div>

          <aside aria-label="評分" className="flex flex-col gap-2.5 rounded-xl border-2 border-[#3C332B] bg-[#F6EFE4] p-3.5">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold tracking-wide text-[#6B5D4F]">平均評分</span>
              {ratingsError ? (
                <div className="flex h-9 items-center">
                  <span className="text-sm font-bold text-red-500">評分載入失敗</span>
                </div>
              ) : count > 0 ? (
                <div className="flex h-9 items-baseline gap-2">
                  <span className="text-3xl font-black leading-none tabular-nums text-[#3C332B]">{average.toFixed(1)}</span>
                  <span className="text-xs text-[#6B5D4F]">({count}人評分)</span>
                </div>
              ) : (
                <div className="flex h-9 items-center">
                  <span className="text-base font-bold text-[#6B5D4F]">尚無評分</span>
                </div>
              )}
              <StaticStars value={count > 0 ? average : 0} />
            </div>

            <div className="flex flex-col gap-1 border-t-2 border-dashed border-[#3C332B]/30 pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-wide text-[#6B5D4F]">你的評分</span>
                {myRating !== null && (
                  <span className="rounded-full border-2 border-[#3C332B] bg-white px-2 py-0.5 text-xs font-bold text-[#3C332B]">已評分</span>
                )}
              </div>
              <RatingStars myRating={myRating} onRate={handleRate} />
            </div>
          </aside>
        </div>

        <div className="border-t-2 border-dashed border-[#3C332B]/30 my-4 md:my-5" />

        <CommentSection
          comments={comments}
          commentsError={commentsError}
          isLoggedIn={!!user}
          currentUid={user?.uid ?? null}
          onSubmit={handleSubmitComment}
          onRequireLogin={() => setShowLoginModal(true)}
          onEdit={handleEditComment}
          onDelete={handleDeleteComment}
        />
      </section>

      <SuccessToast message={toast} />

      <ReportModal
        open={showReportModal}
        onClose={() => setShowReportModal(false)}
        uid={user?.uid ?? ""}
        brands={brandSummaries}
        defaultBrandSlug={slug}
        initialDescription={`「${drink.name}」:`}
        onSuccess={showToast}
      />
    </main>
  );
}
