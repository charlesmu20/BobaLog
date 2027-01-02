"use client";
import { useState, useEffect } from "react";
import { liteClient } from "algoliasearch/lite";

const ALGOLIA_APP_ID = process.env.NEXT_PUBLIC_ALGOLIA_APP_ID as string;
const ALGOLIA_SEARCH_API_KEY = process.env.NEXT_PUBLIC_ALGOLIA_SEARCH_API_KEY as string;

const client = liteClient(ALGOLIA_APP_ID, ALGOLIA_SEARCH_API_KEY);

export type AlgoliaBrandHit = { slug: string; name: string; icon: string };
export type AlgoliaDrinkHit = {
  id: string;
  name: string;
  brandSlug: string;
  brandName: string;
  brandIcon: string;
};

type RawBrandRecord = { slug: string; name: string; icon: string };
type RawDrinkRecord = {
  objectID: string;
  name: string;
  brandSlug: string;
  brandName: string;
  brandIcon: string;
};

export function useAlgoliaSearch(term: string) {
  const [matchedBrands, setMatchedBrands] = useState<AlgoliaBrandHit[]>([]);
  const [matchedDrinks, setMatchedDrinks] = useState<AlgoliaDrinkHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);

  useEffect(() => {
    if (!term) return;

    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 讓使用者立刻看到「搜尋中」提示,不是訂閱外部系統的場景
    setSearching(true);
    setSearchError(false);

    const timer = setTimeout(() => {
      client
        .search<RawBrandRecord | RawDrinkRecord>({
          requests: [
            { indexName: "brands", query: term, hitsPerPage: 5 },
            { indexName: "drinks", query: term, hitsPerPage: 8 },
          ],
        })
        .then(({ results }) => {
          if (cancelled) return;
          const brandsHits = (results[0] as { hits: RawBrandRecord[] }).hits;
          const drinksHits = (results[1] as { hits: RawDrinkRecord[] }).hits;
          setMatchedBrands(brandsHits.map((h) => ({ slug: h.slug, name: h.name, icon: h.icon })));
          setMatchedDrinks(
            drinksHits.map((h) => ({
              id: h.objectID,
              name: h.name,
              brandSlug: h.brandSlug,
              brandName: h.brandName,
              brandIcon: h.brandIcon,
            }))
          );
        })
        .catch((err) => {
          if (cancelled) return;
          console.error("Algolia搜尋失敗:", err);
          setSearchError(true);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term]);

  return { matchedBrands, matchedDrinks, searching, searchError };
}
