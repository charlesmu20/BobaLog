"use client";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { useLogs } from "@/lib/hooks/useLogs";
import { useUserBadges } from "@/lib/hooks/useUserBadges";
import { useFavorites } from "@/lib/hooks/useFavorites";
import { useMyComments } from "@/lib/hooks/useMyComments";
import { useBrands } from "@/lib/hooks/useBrands";
import { useSuccessToast } from "@/lib/hooks/useSuccessToast";
import { calcStreak } from "@/lib/history-utils";
import { BADGES, type BadgeDefinition } from "@/lib/badges";
import { loadingGuard, errorGuard } from "@/components/async-guard";
import { STICKER_CARD_BASE } from "@/lib/sticker-card";
import ProfileHeader from "@/components/profile/profile-header";
import ProfileStats from "@/components/profile/profile-stats";
import SuccessToast from "@/components/ui/success-toast";
import LoginRequiredModal from "@/components/login-required-modal";

const MAIN_CLASS = "w-full min-w-0 max-w-6xl mx-auto px-2.5 py-6 min-h-screen min-[760px]:px-6";

export default function ProfilePage() {
  const { user, checkingAuth, refreshUser } = useCurrentUser();
  const router = useRouter();
  const { logs, logsError, retryLogs } = useLogs(user?.uid ?? null);
  const { unlockedBadges, badgesLoading, badgesError, retryBadges } = useUserBadges();
  const { favoriteBrandSlugs, favoriteDrinkIds, favoritesLoading, favoritesError, retryFavorites } = useFavorites(
    user?.uid ?? null
  );
  const { comments: myComments, commentsLoading, commentsError, retryComments } = useMyComments(user?.uid ?? null);
  const { brands, brandsLoading, brandsError, retry } = useBrands();
  const { toast, showToast } = useSuccessToast();

  const totalAmount = useMemo(() => logs.reduce((sum, log) => sum + log.amount, 0), [logs]);
  const totalCount = logs.length;
  const streakDays = useMemo(() => calcStreak(logs), [logs]);

  const favoriteBrand = useMemo(() => {
    const counts = new Map<string, number>();
    for (const log of logs) counts.set(log.brand, (counts.get(log.brand) ?? 0) + 1);
    let best: { name: string; count: number } | null = null;
    for (const [name, count] of counts) {
      if (!best || count > best.count) best = { name, count };
    }
    return best;
  }, [logs]);

  const favoriteDrink = useMemo(() => {
    const counts = new Map<string, { brand: string; drink: string; count: number }>();
    for (const log of logs) {
      const key = `${log.brand}::${log.drink}`;
      const entry = counts.get(key);
      if (entry) entry.count += 1;
      else counts.set(key, { brand: log.brand, drink: log.drink, count: 1 });
    }
    let best: { brand: string; drink: string; count: number } | null = null;
    for (const entry of counts.values()) {
      if (!best || entry.count > best.count) best = entry;
    }
    return best;
  }, [logs]);

  const recentBadges: BadgeDefinition[] = useMemo(() => {
    return BADGES.filter((b) => unlockedBadges.has(b.id))
      .sort((a, b) => unlockedBadges.get(b.id)!.getTime() - unlockedBadges.get(a.id)!.getTime())
      .slice(0, 2);
  }, [unlockedBadges]);

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/");
  };

  if (checkingAuth) return loadingGuard(MAIN_CLASS);

  if (!user) {
    return (
      <main className={MAIN_CLASS}>
        <LoginRequiredModal open onClose={() => router.replace("/")} />
      </main>
    );
  }

  if (brandsLoading || badgesLoading || favoritesLoading || commentsLoading) {
    return loadingGuard(MAIN_CLASS);
  }

  if (brandsError) return errorGuard(MAIN_CLASS, "品牌資料載入失敗", undefined, retry);
  if (badgesError) return errorGuard(MAIN_CLASS, "勳章資料載入失敗", undefined, retryBadges);
  if (commentsError) return errorGuard(MAIN_CLASS, "留言資料載入失敗", undefined, retryComments);
  if (favoritesError) return errorGuard(MAIN_CLASS, "收藏資料載入失敗", undefined, retryFavorites);
  if (logsError) return errorGuard(MAIN_CLASS, "日誌資料載入失敗", undefined, retryLogs);

  return (
    <main className={MAIN_CLASS}>
      <div className={`${STICKER_CARD_BASE} overflow-hidden shadow-[4px_4px_0_0_#3C332B]`}>
        <ProfileHeader user={user} onRefresh={refreshUser} onError={showToast} onSuccess={showToast} onLogout={handleLogout} />

        <div className="px-4 pb-4 pt-5 min-[760px]:px-6 min-[760px]:pb-5">
          <ProfileStats
            totalAmount={totalAmount}
            totalCount={totalCount}
            streakDays={streakDays}
            unlockedBadgeCount={unlockedBadges.size}
            totalBadgeCount={BADGES.length}
            favoriteBrand={favoriteBrand}
            favoriteDrink={favoriteDrink}
            brands={brands}
            recentBadges={recentBadges}
            favoriteBrandCount={favoriteBrandSlugs.length}
            favoriteDrinkCount={favoriteDrinkIds.length}
            commentCount={myComments.length}
          />
        </div>
      </div>

      <SuccessToast message={toast} />
    </main>
  );
}
