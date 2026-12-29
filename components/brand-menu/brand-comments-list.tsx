"use client";
import { useMemo } from "react";
import Link from "next/link";
import { User } from "lucide-react";
import type { BrandComment } from "@/lib/hooks/useBrandComments";
import type { Drink } from "@/lib/brands";
import { STICKER_CARD_BASE } from "@/lib/sticker-card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useImagesReady } from "@/lib/hooks/useImagesReady";

function formatRelativeTime(timestamp: number) {
  const diffMs = Date.now() - timestamp;
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "剛剛";
  if (minutes < 60) return `${minutes}分鐘前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}小時前`;
  const days = Math.floor(hours / 24);
  return `${days}天前`;
}

export default function BrandCommentsList({
  brandSlug,
  comments,
  commentsError = false,
  drinks,
}: {
  brandSlug: string;
  comments: BrandComment[];
  commentsError?: boolean;
  drinks: Drink[];
}) {
  const drinkNameById = new Map(drinks.map((d) => [d.id, d.name]));

  const photoUrls = useMemo(() => comments.map((c) => c.photoURL), [comments]);
  const avatarsReady = useImagesReady(photoUrls);

  if (commentsError) {
    return <p className="text-sm text-red-500 py-6 text-center">留言載入失敗,重新整理看看</p>;
  }

  if (comments.length === 0) {
    return <p className="text-sm text-[#6B5D4F] py-6 text-center">這個品牌還沒有任何留言</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {comments.map((c) => {
        const drinkName = drinkNameById.get(c.drinkId);
        return (
          <div key={c.id} className={`${STICKER_CARD_BASE} p-3.5`}>
            <div className="flex items-start gap-2.5">
              <Avatar className="w-8 h-8 border-2 border-[#3C332B] flex-shrink-0">
                <AvatarImage src={avatarsReady ? (c.photoURL ?? undefined) : undefined} alt={c.displayName} />
                <AvatarFallback className="bg-white">
                  <User className="w-4 h-4" style={{ color: "#3C332B" }} />
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-sm font-bold text-[#3C332B]">{c.displayName}</span>
                  <span className="text-xs text-[#9A8B7A]">{formatRelativeTime(c.createdAt)}</span>
                  {drinkName && (
                    <Link
                      href={`/brand/${brandSlug}/drink/${c.drinkId}`}
                      className="text-xs font-semibold bg-[#A6C285] text-[#3C332B] border border-[#3C332B] px-2 py-0.5 rounded-full hover:bg-[#95B374] transition-colors"
                    >
                      {drinkName}
                    </Link>
                  )}
                </div>
                <p className="text-sm text-[#3C332B] mt-1 break-words">{c.text}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
