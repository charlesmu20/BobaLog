
import type { CatalogBrand, CatalogDrink } from "../catalog";

export type CandidateDrink = { brand: CatalogBrand; drink: CatalogDrink };

const MAX_PER_BRAND = 8;
export const MAX_TOTAL = 30;

export function buildCandidateDrinks(
  brandDrinkPools: { brand: CatalogBrand; drinks: CatalogDrink[] }[],
  preferredKeywords: string[] = [],
  maxPerBrand: number = MAX_PER_BRAND
): CandidateDrink[] {
  const flat: CandidateDrink[] = [];
  for (const { brand, drinks } of brandDrinkPools) {
    for (const drink of drinks) {
      flat.push({ brand, drink });
    }
  }

  const prioritized = prioritizeByKeywords(flat, preferredKeywords);

  const result: CandidateDrink[] = [];
  const countPerBrand = new Map<string, number>();
  for (const candidate of prioritized) {
    if (result.length >= MAX_TOTAL) break;
    const usedByThisBrand = countPerBrand.get(candidate.brand.id) ?? 0;
    if (usedByThisBrand >= maxPerBrand) continue;
    result.push(candidate);
    countPerBrand.set(candidate.brand.id, usedByThisBrand + 1);
  }

  return result;
}

function includesKeyword(text: string, keyword: string): boolean {
  if (keyword !== "奶茶") return text.includes(keyword);
  let searchFrom = 0;
  while (true) {
    const index = text.indexOf(keyword, searchFrom);
    if (index === -1) return false;
    if (text[index - 1] !== "鮮") return true;
    searchFrom = index + 1;
  }
}

function matchesKeywords(drink: CatalogDrink, keywords: string[]): boolean {
  const text = `${drink.name} ${drink.category ?? ""} ${drink.note ?? ""}`;
  return keywords.some((keyword) => includesKeyword(text, keyword));
}

function prioritizeByKeywords(candidates: CandidateDrink[], keywords: string[]): CandidateDrink[] {
  if (keywords.length === 0) return weightedShuffle(candidates);

  const matched: CandidateDrink[] = [];
  const rest: CandidateDrink[] = [];
  for (const candidate of candidates) {
    (matchesKeywords(candidate.drink, keywords) ? matched : rest).push(candidate);
  }
  return [...weightedShuffle(matched), ...weightedShuffle(rest)];
}

export function anyDrinkMatchesKeywords(
  brandDrinkPools: { brand: CatalogBrand; drinks: CatalogDrink[] }[],
  keywords: string[]
): boolean {
  if (keywords.length === 0) return true;
  return brandDrinkPools.some(({ drinks }) => drinks.some((drink) => matchesKeywords(drink, keywords)));
}

function weightedShuffle(candidates: CandidateDrink[]): CandidateDrink[] {
  const n = candidates.length;
  if (n <= 1) return candidates;
  const withKey = candidates.map((candidate, index) => ({
    candidate,
    key: -Math.log(Math.random()) / (n - index),
  }));
  withKey.sort((a, b) => a.key - b.key);
  return withKey.map((w) => w.candidate);
}
