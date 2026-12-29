"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { useUserBadges } from "@/lib/hooks/useUserBadges";
import { BADGES, type BadgeDefinition } from "@/lib/badges";
import { MedalA } from "@/components/badges/medal-a";
import { STICKER_CARD_BASE } from "@/lib/sticker-card";

type ToastItem = { id: string; badgeId: string };

export default function BadgeUnlockToast() {
  const { user } = useCurrentUser();
  const { unlockedBadges, badgesLoading } = useUserBadges();
  const seenRef = useRef<Set<string> | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    seenRef.current = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToasts([]);
  }, [user?.uid]);

  useEffect(() => {
    if (badgesLoading) return;

    if (seenRef.current === null) {
      seenRef.current = new Set(unlockedBadges.keys());
      return;
    }
    const newlyUnlocked: string[] = [];
    for (const badgeId of unlockedBadges.keys()) {
      if (!seenRef.current.has(badgeId)) {
        newlyUnlocked.push(badgeId);
      }
    }
    seenRef.current = new Set(unlockedBadges.keys());

    if (newlyUnlocked.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setToasts((prev) => [
        ...prev,
        ...newlyUnlocked.map((badgeId) => ({ id: crypto.randomUUID(), badgeId })),
      ]);
    }
  }, [unlockedBadges, badgesLoading]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-xs flex-col gap-2">
      {toasts.map((t) => {
        const badge = BADGES.find((b) => b.id === t.badgeId);
        if (!badge) return null;
        return <BadgeToastCard key={t.id} item={t} badge={badge} onDismiss={dismiss} />;
      })}
    </div>
  );
}

function BadgeToastCard({
  item,
  badge,
  onDismiss,
}: {
  item: ToastItem;
  badge: BadgeDefinition;
  onDismiss: (id: string) => void;
}) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(item.id), 5000);
    return () => clearTimeout(timer);
  }, [item.id, onDismiss]);

  return (
    <div
      role="status"
      className={`flex items-center gap-3 p-3 ${STICKER_CARD_BASE} shadow-[4px_4px_0_0_#3C332B] animate-in fade-in slide-in-from-bottom-4 duration-300`}
    >
      <div className="size-12 shrink-0">
        <MedalA badge={badge} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-[#A6C285]">勳章解鎖！</p>
        <p className="truncate text-sm font-black text-[#4A3424]">{badge.title}</p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="關閉"
        className="shrink-0 text-[#8A7A63] hover:text-[#4A3424]"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
