
import type { Firestore } from "firebase-admin/firestore";
import type { ChatTurn } from "../gemini";
import type { CatalogBrand, CatalogDrink } from "../catalog";
import { loadCatalog, matchBrand } from "../catalog";
import { findNearbyBrands } from "./nearbyBrands";
import { resolveBrandDrinkQuery } from "./recommendCatalog";
import { buildCandidateDrinks, anyDrinkMatchesKeywords, MAX_TOTAL, type CandidateDrink } from "./candidateDrinks";
import { resolveLocationName } from "./places";
import {
  pickRecommendation,
  buildClarifyingQuestion,
  buildBrandClarifyingQuestion,
  type RecommendIntentResult,
} from "./recommendGemini";

export type RecommendChatResult =
  | { type: "reply"; text: string }
  | { type: "recommendation"; brand: CatalogBrand; drink: CatalogDrink; reason: string }
  | {
      type: "multiplePicks";
      picks: { brand: CatalogBrand; drink: CatalogDrink }[];
      reason?: string;
      hasMore: boolean;
    }
  | { type: "clarify"; text: string; tasteOptions: string[] };

export async function resolveRecommendChatFromIntent(
  db: Firestore,
  geminiApiKey: string,
  placesApiKey: string,
  message: string,
  history: ChatTurn[],
  userLocation: { lat: number; lng: number } | null,
  intent: Extract<RecommendIntentResult, { type: "intent" }>
): Promise<RecommendChatResult> {
  const catalog = await loadCatalog(db);

  if (intent.brandNameRaw) {
    const query = resolveBrandDrinkQuery(intent.brandNameRaw, catalog);
    if (query.type !== "inBrand") {
      return {
        type: "reply",
        text: `不好意思,我這邊找不到「${intent.brandNameRaw}」這個品牌,要不要換一個名稱試試看?`,
      };
    }

    if (intent.keywords.length === 0 && !intent.noPreference) {
      const clarifying = buildBrandClarifyingQuestion(query.brand.name);
      return { type: "clarify", text: clarifying.text, tasteOptions: clarifying.tasteOptions };
    }

    const candidates = buildCandidateDrinks(
      [{ brand: query.brand, drinks: query.drinks }],
      intent.keywords,
      MAX_TOTAL
    );
    return await pickFromCandidates(geminiApiKey, message, history, candidates, {
      asCardsWithoutReason: intent.keywords.length === 0 && intent.noPreference,
    });
  }

  let location = userLocation;
  if (intent.mentionedLocationRaw) {
    try {
      const resolved = await resolveLocationName(db, placesApiKey, intent.mentionedLocationRaw);
      if (resolved) {
        location = resolved;
      }
    } catch (err) {
      console.error("[推薦]resolveLocationName失敗,當作解析不到地點處理:", err);
    }
  }

  let nearbyResult: Awaited<ReturnType<typeof findNearbyBrands>> | null = null;
  if (location) {
    try {
      nearbyResult = await findNearbyBrands(db, placesApiKey, location, catalog);
    } catch (err) {
      console.error("[推薦]findNearbyBrands失敗,當作沒有附近品牌資料處理:", err);
    }
  }

  if (!nearbyResult && intent.nearbyBrandNamesRaw.length > 0) {
    const seenBrandIds = new Set<string>();
    const matchedBrands: CatalogBrand[] = [];
    for (const rawName of intent.nearbyBrandNamesRaw) {
      const brand = matchBrand(rawName, catalog);
      if (brand && !seenBrandIds.has(brand.id)) {
        seenBrandIds.add(brand.id);
        matchedBrands.push(brand);
      }
    }
    nearbyResult =
      matchedBrands.length > 0
        ? { type: "nearby", brands: matchedBrands }
        : { type: "allBrands", brands: catalog };
  }

  const nearbyBrands = nearbyResult ? nearbyResult.brands : null;

  if (intent.keywords.length > 0) {
    const pool = nearbyBrands ?? catalog;

    const isNearbyPool = nearbyResult?.type === "nearby";
    const nearbyPoolHasMatch = isNearbyPool
      ? anyDrinkMatchesKeywords(
          pool.map((brand) => ({ brand, drinks: brand.drinks })),
          intent.keywords
        )
      : true;
    const fallbackToAllBrands = isNearbyPool && !nearbyPoolHasMatch;
    const effectivePool = fallbackToAllBrands ? catalog : pool;

    const candidates = buildCandidateDrinks(
      effectivePool.map((brand) => ({ brand, drinks: brand.drinks })),
      intent.keywords
    );
    return await pickFromCandidates(geminiApiKey, message, history, candidates, {
      nearbyNote: isNearbyPool && !fallbackToAllBrands,
      fallbackNote: fallbackToAllBrands,
    });
  }

  if (intent.noPreference) {
    return {
      type: "reply",
      text: "不好意思,我這邊至少需要知道你想喝的類型,或是想喝哪個品牌,才能幫你推薦喔,要不要告訴我看看?",
    };
  }

  const clarifying = buildClarifyingQuestion({ askNearbyBrand: nearbyResult === null });
  return { type: "clarify", text: clarifying.text, tasteOptions: clarifying.tasteOptions };
}

function appendNote(reason: string, options: { nearbyNote?: boolean; fallbackNote?: boolean }, forOptions: boolean): string {
  if (options.fallbackNote) {
    return `${reason}(附近的品牌沒有找到,這是全部合作品牌裡${forOptions ? "整理的推薦" : "找到的"},出發前記得先確認一下附近有沒有分店)`;
  }
  if (options.nearbyNote) {
    return `${reason}(這是根據你附近的飲料店${forOptions ? "整理的推薦" : "推薦的"})`;
  }
  return reason;
}

async function pickFromCandidates(
  apiKey: string,
  message: string,
  history: ChatTurn[],
  candidates: CandidateDrink[],
  options: { asCardsWithoutReason?: boolean; nearbyNote?: boolean; fallbackNote?: boolean } = {}
): Promise<RecommendChatResult> {
  if (candidates.length === 0) {
    return { type: "reply", text: "不好意思,目前找不到符合的選項,要不要換個條件試試看?" };
  }

  const picked = await pickRecommendation(apiKey, message, history, candidates);

  if (picked.type === "picked") {
    const reason = appendNote(picked.reason, options, false);
    return { type: "recommendation", brand: picked.brand, drink: picked.drink, reason };
  }

  if (picked.type === "options") {
    const hasMore = candidates.length > picked.options.length;
    if (options.asCardsWithoutReason) {
      return { type: "multiplePicks", picks: picked.options, hasMore };
    }
    const reason = appendNote(picked.reason, options, true);
    return { type: "multiplePicks", picks: picked.options, reason, hasMore };
  }

  if (picked.type === "invalidIndex") {
    return { type: "reply", text: "不好意思,我這邊選擇的時候出了點問題,可以再說一次你的需求嗎?" };
  }
  return { type: "reply", text: picked.text };
}
