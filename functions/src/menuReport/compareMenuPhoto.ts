
import type { Firestore } from "firebase-admin/firestore";
import { extractMenuFromPhoto, type ExtractedDrink, type ExtractedAddOn } from "./geminiMenuExtract";

export type MenuDiffType = "newItem" | "priceMismatch" | "possiblyRemoved";

export type DrinkDiffItem = {
  diffId: string;
  type: MenuDiffType;
  name: string;
  currentPrices?: { M: number; L: number };
  extractedPrices?: { M: number; L: number };
  drinkId?: string;
  category?: string | null;
  note?: string | null;
};

export type AddOnDiffItem = {
  diffId: string;
  type: MenuDiffType;
  name: string;
  currentPrice?: number;
  extractedPrice?: number;
};

export type MenuDiffResult = {
  drinks: DrinkDiffItem[];
  addOns: AddOnDiffItem[];
  drinksCompared: boolean;
  addOnsCompared: boolean;
  uncertainNote?: string;
};

let diffIdCounter = 0;
function nextDiffId(): string {
  diffIdCounter += 1;
  return `diff-${Date.now()}-${diffIdCounter}`;
}

function normalizeName(name: string): string {
  return name.trim().replace(/[・･•‧]/g, "·").replace(/\s+/g, "");
}

function splitMergedName(name: string): string[] {
  return name
    .split("/")
    .map((part) => normalizeName(part))
    .filter((part) => part.length > 0);
}

function diffDrinks(
  ourDrinks: { id: string; name: string; category: string | null; note: string | null; prices: { M: number; L: number } }[],
  extracted: ExtractedDrink[]
): DrinkDiffItem[] {
  const result: DrinkDiffItem[] = [];
  const matchedOurDrinkIds = new Set<string>();

  for (const item of extracted) {
    const normalizedExtractedName = normalizeName(item.name);
    const match = ourDrinks.find((d) => normalizeName(d.name) === normalizedExtractedName);

    if (!match) {
      result.push({
        diffId: nextDiffId(),
        type: "newItem",
        name: item.name,
        extractedPrices: { M: item.priceM, L: item.priceL },
        note: item.note ?? null,
      });
      continue;
    }

    matchedOurDrinkIds.add(match.id);
    const priceDiffers = match.prices.M !== item.priceM || match.prices.L !== item.priceL;
    if (priceDiffers) {
      result.push({
        diffId: nextDiffId(),
        type: "priceMismatch",
        name: match.name,
        currentPrices: match.prices,
        extractedPrices: { M: item.priceM, L: item.priceL },
        drinkId: match.id,
        category: match.category,
        note: match.note,
      });
    }
  }

  for (const drink of ourDrinks) {
    if (matchedOurDrinkIds.has(drink.id)) continue;
    result.push({
      diffId: nextDiffId(),
      type: "possiblyRemoved",
      name: drink.name,
      currentPrices: drink.prices,
      drinkId: drink.id,
      category: drink.category,
      note: drink.note,
    });
  }

  return result;
}

function diffAddOns(
  ourAddOns: { name: string; price: number }[],
  extracted: ExtractedAddOn[]
): AddOnDiffItem[] {
  const result: AddOnDiffItem[] = [];
  const matchedOurNames = new Set<string>();

  for (const item of extracted) {
    const normalizedExtractedName = normalizeName(item.name);
    const match = ourAddOns.find((a) => normalizeName(a.name) === normalizedExtractedName);

    if (!match) {
      const parts = splitMergedName(item.name);
      if (parts.length > 1) {
        const partMatches = parts.map((part) => ourAddOns.find((a) => normalizeName(a.name) === part));
        const allMatched = partMatches.every((m) => m && m.price === item.price);
        if (allMatched) {
          for (const m of partMatches) matchedOurNames.add(normalizeName(m!.name));
          continue;
        }
      }

      result.push({
        diffId: nextDiffId(),
        type: "newItem",
        name: item.name,
        extractedPrice: item.price,
      });
      continue;
    }

    matchedOurNames.add(normalizeName(match.name));
    if (match.price !== item.price) {
      result.push({
        diffId: nextDiffId(),
        type: "priceMismatch",
        name: match.name,
        currentPrice: match.price,
        extractedPrice: item.price,
      });
    }
  }

  for (const addOn of ourAddOns) {
    if (matchedOurNames.has(normalizeName(addOn.name))) continue;
    result.push({
      diffId: nextDiffId(),
      type: "possiblyRemoved",
      name: addOn.name,
      currentPrice: addOn.price,
    });
  }

  return result;
}

export async function compareMenuPhoto(
  db: Firestore,
  geminiApiKey: string,
  brandSlug: string,
  photoUrl: string
): Promise<MenuDiffResult> {
  const photoResponse = await fetch(photoUrl);
  if (!photoResponse.ok) {
    throw new Error(`下載回報照片失敗(${photoResponse.status})`);
  }
  const photoBuffer = await photoResponse.arrayBuffer();
  const photoBase64 = Buffer.from(photoBuffer).toString("base64");

  const brandRef = db.collection("brands").doc(brandSlug);
  const [brandSnap, drinksSnap, extraction] = await Promise.all([
    brandRef.get(),
    brandRef.collection("drinks").get(),
    extractMenuFromPhoto(geminiApiKey, photoBase64, "image/jpeg"),
  ]);

  const ourDrinks = drinksSnap.docs.map((d) => {
    const data = d.data() as { name: string; category: string | null; note: string | null; prices: { M: number; L: number } };
    return { id: d.id, name: data.name, category: data.category ?? null, note: data.note ?? null, prices: data.prices };
  });
  const ourAddOns = ((brandSnap.data()?.addOns as { name: string; price: number }[]) ?? []);

  if (!extraction.drinksVisible && !extraction.addOnsVisible) {
    throw new Error("AI完全辨識不出菜單內容,請確認照片清晰度或重新拍攝");
  }

  const drinkDiffs = extraction.drinksVisible ? diffDrinks(ourDrinks, extraction.drinks) : [];
  const addOnDiffs = extraction.addOnsVisible ? diffAddOns(ourAddOns, extraction.addOns) : [];

  const massRemovalWarning = (
    label: string,
    diffs: { type: MenuDiffType }[],
    totalCount: number
  ): string | null => {
    const MIN_COUNT = 3;
    const RATIO_THRESHOLD = 0.2;
    const removedCount = diffs.filter((d) => d.type === "possiblyRemoved").length;
    if (totalCount === 0 || removedCount < MIN_COUNT || removedCount / totalCount < RATIO_THRESHOLD) {
      return null;
    }
    return (
      `⚠️本次比對有${removedCount}/${totalCount}款${label}被判斷為疑似下架,比例偏高,` +
      `很可能是照片沒有拍到完整${label}區塊(例如漏拍了某個分類),不是真的這麼多品項` +
      `同時下架——套用前請先確認照片有沒有涵蓋全部${label}區塊。`
    );
  };
  const extraWarnings = [
    extraction.drinksVisible ? massRemovalWarning("飲料", drinkDiffs, ourDrinks.length) : null,
    extraction.addOnsVisible ? massRemovalWarning("加料", addOnDiffs, ourAddOns.length) : null,
  ].filter((w): w is string => w !== null);
  const combinedNote = [extraction.uncertainNote, ...extraWarnings].filter(Boolean).join("\n");

  return {
    drinks: drinkDiffs,
    addOns: addOnDiffs,
    drinksCompared: extraction.drinksVisible,
    addOnsCompared: extraction.addOnsVisible,
    ...(combinedNote ? { uncertainNote: combinedNote } : {}),
  };
}
