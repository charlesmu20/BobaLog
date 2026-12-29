"use client";
import { useMemo, useState } from "react";
import { useBrands } from "@/lib/hooks/useBrands";
import type { Drink } from "@/lib/brands";

export type SearchBrand = {
  name: string;
  slug: string;
  icon: string;
};

export type SearchDrink = Drink & {
  id: string;
  brandName: string;
  brandSlug: string;
  brandIcon: string;
};

export function useSearchIndex() {
  const [shouldLoad, setShouldLoad] = useState(false);
  const { brands, brandsLoading } = useBrands(shouldLoad);

  const derived = useMemo(() => {
    const searchBrands: SearchBrand[] = brands.map(({ name, slug, icon }) => ({ name, slug, icon }));
    const searchDrinks: SearchDrink[] = brands.flatMap((b) =>
      b.drinks.map((d) => ({
        ...d,
        id: d.id!,
        brandName: b.name,
        brandSlug: b.slug,
        brandIcon: b.icon,
      }))
    );
    return { brands: searchBrands, drinks: searchDrinks };
  }, [brands]);

  return {
    ...derived,
    indexLoading: brandsLoading,
    indexLoaded: brands.length > 0,
    loadIndex: () => setShouldLoad(true),
  };
}
