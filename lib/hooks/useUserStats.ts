"use client";
import useSWR from "swr";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";
import type { UserStats } from "@/lib/badges";

async function fetchUserStats(): Promise<UserStats> {
  const getMyStats = httpsCallable<void, UserStats>(functions, "getMyStats");
  const result = await getMyStats();
  return result.data;
}

export function useUserStats(uid: string | null) {
  const { data, error, isLoading, mutate } = useSWR(uid ? ["user-stats", uid] : null, fetchUserStats);

  return {
    stats: data ?? null,
    statsLoading: isLoading,
    statsError: !!error,
    retry: () => mutate(),
  };
}
