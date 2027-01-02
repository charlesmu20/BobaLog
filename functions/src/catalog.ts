
import type { Firestore } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";

export type CatalogDrink = {
  id: string;
  name: string;
  category?: string;
  note?: string;
  prices: { M: number; L: number };
};

export type CatalogAddOn = {
  name: string;
  price: number;
};

export type CatalogBrand = {
  id: string;
  name: string;
  slug: string;
  icon: string;
  drinks: CatalogDrink[];
  addOns: CatalogAddOn[];
};

function normalize(text: string) {
  const base = text.toLowerCase().replace(/の/g, "").trim();
  if (base.length > 2 && base.endsWith("茶")) {
    return base.slice(0, -1);
  }
  return base;
}

function normalizeKeepTrailingTea(text: string): string {
  return text.toLowerCase().replace(/の/g, "").trim();
}

const CHINESE_DIGITS: Record<string, number> = {
  零: 0,
  一: 1,
  二: 2,
  兩: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

function convertChineseNumeralsToDigits(text: string): string {
  let result = "";
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    if (char in CHINESE_DIGITS && text[i + 1] === "十") {
      const tens = CHINESE_DIGITS[char];
      if (text[i + 2] in CHINESE_DIGITS) {
        result += String(tens * 10 + CHINESE_DIGITS[text[i + 2]]);
        i += 3;
      } else {
        result += String(tens * 10);
        i += 2;
      }
      continue;
    }
    if (char === "十") {
      result += "10";
      i++;
      continue;
    }
    if (char in CHINESE_DIGITS) {
      result += String(CHINESE_DIGITS[char]);
      i++;
      continue;
    }
    result += char;
    i++;
  }
  return result;
}

function looseMatch(rawText: string, canonicalName: string) {
  const a = normalize(rawText);
  const b = normalize(canonicalName);
  if (a && b && (a.includes(b) || b.includes(a))) return true;

  const aKeepTea = normalizeKeepTrailingTea(rawText);
  const bKeepTea = normalizeKeepTrailingTea(canonicalName);
  if (!aKeepTea || !bKeepTea) return false;
  return aKeepTea.includes(bKeepTea) || bKeepTea.includes(aKeepTea);
}

function isSubsequence(shorter: string, longer: string): boolean {
  let i = 0;
  for (const char of longer) {
    if (char === shorter[i]) i++;
  }
  return i === shorter.length;
}

function subsequenceMatch(rawText: string, canonicalName: string): boolean {
  const a = normalize(rawText);
  const b = normalize(canonicalName);
  if (!a || !b) return false;
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  if (shorter.length < 3) return false;
  return isSubsequence(shorter, longer);
}

function editDistance(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

export function matchBrand(rawText: string, brands: CatalogBrand[]): CatalogBrand | null {
  const convertedText = convertChineseNumeralsToDigits(rawText);
  const exact = brands.find((b) => looseMatch(rawText, b.name) || looseMatch(convertedText, b.name));
  if (exact) return exact;

  const a = normalize(rawText);
  const aConverted = normalize(convertedText);
  return (
    brands.find((b) => {
      const bNormalized = normalize(b.name);
      return editDistance(a, bNormalized) <= 1 || editDistance(aConverted, bNormalized) <= 1;
    }) ?? null
  );
}

function typoMatch(rawText: string, canonicalName: string): boolean {
  const a = normalize(rawText);
  const b = normalize(canonicalName);
  if (a.length < 3 || b.length < 3) return false;
  return editDistance(a, b) <= 1;
}

function matchByTiers<T>(rawText: string, items: T[], getName: (item: T) => string): T[] {
  const exact = items.filter((item) => normalize(getName(item)) === normalize(rawText));
  if (exact.length > 0) return exact;

  const loose = items.filter((item) => looseMatch(rawText, getName(item)));
  if (loose.length > 0) return loose;

  const subsequence = items.filter((item) => subsequenceMatch(rawText, getName(item)));
  if (subsequence.length > 0) return subsequence;

  return items.filter((item) => typoMatch(rawText, getName(item)));
}

export function matchDrinkInBrand(rawText: string, brand: CatalogBrand): CatalogDrink[] {
  return matchByTiers(rawText, brand.drinks, (d) => d.name);
}

export function matchDrinkAcrossBrands(
  rawText: string,
  brands: CatalogBrand[]
): { brand: CatalogBrand; drink: CatalogDrink }[] {
  const flattened = brands.flatMap((brand) => brand.drinks.map((drink) => ({ brand, drink })));
  return matchByTiers(rawText, flattened, (item) => item.drink.name);
}

export function matchAddOnInBrand(rawText: string, brand: CatalogBrand): CatalogAddOn[] {
  return matchByTiers(rawText, brand.addOns, (a) => a.name);
}

let cachedCatalog: { data: CatalogBrand[]; fetchedAt: number } | null = null;
const CATALOG_CACHE_TTL_MS = 60 * 1000;

const CATALOG_CACHE_COLLECTION = "cache";
const CATALOG_CACHE_DOC_ID = "catalog";

export async function loadCatalog(db: Firestore): Promise<CatalogBrand[]> {
  if (cachedCatalog && Date.now() - cachedCatalog.fetchedAt < CATALOG_CACHE_TTL_MS) {
    logger.info("[菜單快取] 命中本機記憶體快取,沒有碰Firestore");
    return cachedCatalog.data;
  }

  const cacheDocRef = db.collection(CATALOG_CACHE_COLLECTION).doc(CATALOG_CACHE_DOC_ID);

  try {
    const cacheSnap = await cacheDocRef.get();
    const cached = cacheSnap.data() as { data: CatalogBrand[]; fetchedAt: number } | undefined;
    if (cached && Date.now() - cached.fetchedAt < CATALOG_CACHE_TTL_MS) {
      cachedCatalog = cached;
      logger.info("[菜單快取] 命中共用Firestore快取文件,只讀了1次,沒有重新查全部品牌");
      return cached.data;
    }
  } catch (err) {
    console.error("讀取共用菜單快取失敗,改成重新查詢完整菜單", err);
  }

  logger.info("[菜單快取] 快取沒命中(過期或是第一次),真的重新查一次全部品牌+飲料");
  const brandsSnap = await db.collection("brands").get();

  const data = await Promise.all(
    brandsSnap.docs.map(async (brandDoc) => {
      const brandData = brandDoc.data();
      const drinksSnap = await db.collection("brands").doc(brandDoc.id).collection("drinks").get();
      return {
        id: brandDoc.id,
        name: brandData.name,
        slug: brandData.slug,
        icon: brandData.icon,
        drinks: drinksSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CatalogDrink, "id">),
        })),
        addOns: (brandData.addOns as CatalogAddOn[] | undefined) ?? [],
      };
    })
  );

  const fetchedAt = Date.now();
  cachedCatalog = { data, fetchedAt };

  try {
    await cacheDocRef.set({ data, fetchedAt });
  } catch (err) {
    console.error("寫入共用菜單快取失敗", err);
  }

  return data;
}
