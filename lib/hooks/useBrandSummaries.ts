"use client";
import useSWR from "swr";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { BrandSummary } from "@/lib/brands";

const EMPTY_BRANDS: BrandSummary[] = [];

async function fetchBrandSummaries(): Promise<BrandSummary[]> {
  const brandsSnapshot = await getDocs(collection(db, "brands"));
  return brandsSnapshot.docs.map((d) => d.data() as BrandSummary);
}

export function useBrandSummaries() {
  const { data, error, isLoading, mutate } = useSWR("brands", fetchBrandSummaries);

  return {
    brands: data ?? EMPTY_BRANDS,
    brandsLoading: isLoading,
    brandsError: !!error,
    retry: () => mutate(),
  };
}
