"use client";
import { requireLogin } from "@/lib/login-guard";

export function useFavoriteToggle(
  user: unknown,
  onRequireLogin: () => void,
  showToast: (message: string) => void
) {
  return (wasFavorited: boolean, toggle: () => void) => {
    if (!requireLogin(user, onRequireLogin)) return;
    toggle();
    showToast(wasFavorited ? "已取消收藏" : "已加入收藏");
  };
}
