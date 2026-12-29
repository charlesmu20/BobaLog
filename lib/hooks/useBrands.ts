"use client";

import useSWR from "swr";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Brand, Drink } from "@/lib/brands";

async function fetchBrands(): Promise<Brand[]> {
  const brandsSnapshot = await getDocs(collection(db, "brands"));
  return Promise.all(
    brandsSnapshot.docs.map(async (brandDoc) => {
      const drinksSnapshot = await getDocs(collection(db, "brands", brandDoc.id, "drinks"));
      const drinks = drinksSnapshot.docs.map((d) => ({ ...(d.data() as Drink), id: d.id }));
      return { ...brandDoc.data(), drinks } as Brand;
    })
  );
}

export function useBrands(enabled: boolean = true) {
  const { data, error, isLoading, mutate } = useSWR(enabled ? "brands-with-drinks" : null, fetchBrands);

  return {
    brands: data ?? [],
    brandsLoading: isLoading,
    brandsError: !!error,
    retry: () => mutate(),
  };
}
