
import type { Firestore } from "firebase-admin/firestore";
import type { ExtractedDrink } from "./extractLogDraft";
import {
  loadCatalog,
  matchBrand,
  matchDrinkInBrand,
  matchDrinkAcrossBrands,
  matchAddOnInBrand,
  type CatalogBrand,
} from "../catalog";

export type DraftItem = {
  brandName: string;
  brandIcon: string;
  brandSlug: string;
  drinkName: string;
  drinkId: string;
  size: "M" | "L" | null;
  amount: number;
  note: string;
  addOns: { name: string; price: number }[];
};

export type ChatLogResult =
  | {
      type: "question";
      text: string;
    }
  | {
      type: "drafts";
      drafts: DraftItem[];
    };

export async function resolveLogDraftFromItems(db: Firestore, items: ExtractedDrink[]): Promise<ChatLogResult> {
  const catalog = await loadCatalog(db);

  const outcomes: MatchOutcome[] = items.map((item, index) => matchOneItem(item, index, catalog));
  const failures = outcomes.filter((o): o is MatchFailure => !o.ok);

  if (failures.length > 0) {
    if (items.length === 1) {
      return { type: "question", text: describeFailure(failures[0]) };
    }

    const lines = failures.map((f) => `第${f.index + 1}杯${describeFailureShort(f)}`);
    return {
      type: "question",
      text: `這次偵測到${items.length}杯飲料,但:\n${lines.join("\n")}\n麻煩你重新完整描述一下這${items.length}杯分別是什麼品牌、飲料(跟杯型)。`,
    };
  }

  return {
    type: "drafts",
    drafts: outcomes.filter((o): o is MatchSuccess => o.ok).map((o) => o.draft),
  };
}

type MatchSuccess = { ok: true; index: number; draft: DraftItem };
type MatchFailure =
  | { ok: false; index: number; drinkName: string; reason: "not_found" }
  | { ok: false; index: number; drinkName: string; reason: "ambiguous"; options: string[] }
  | { ok: false; index: number; drinkName: string; reason: "size_unclear"; drinkLabel: string }
  | { ok: false; index: number; item: ExtractedDrink; reason: "brand_not_found" };
type MatchOutcome = MatchSuccess | MatchFailure;

function matchOneItem(item: ExtractedDrink, index: number, catalog: CatalogBrand[]): MatchOutcome {
  const brand = item.brandName ? matchBrand(item.brandName, catalog) : null;

  if (item.brandName && !brand) {
    return { ok: false, index, item, reason: "brand_not_found" };
  }

  const candidates = brand
    ? matchDrinkInBrand(item.drinkName, brand).map((drink) => ({ brand, drink }))
    : matchDrinkAcrossBrands(item.drinkName, catalog);

  if (candidates.length === 0) {
    return { ok: false, index, drinkName: item.drinkName, reason: "not_found" };
  }

  if (candidates.length > 1) {
    const options = candidates.map((c, i) => `${i + 1}. ${c.brand.name}的${c.drink.name}`);
    return { ok: false, index, drinkName: item.drinkName, reason: "ambiguous", options };
  }

  const { brand: resolvedBrand, drink } = candidates[0];
  const hasSizeOptions = drink.prices.M !== drink.prices.L;

  if (hasSizeOptions && !item.size) {
    return { ok: false, index, drinkName: item.drinkName, reason: "size_unclear", drinkLabel: drink.name };
  }

  const size = hasSizeOptions ? item.size : null;

  const resolvedAddOns: { name: string; price: number }[] = [];
  const unmatchedAddOnTexts: string[] = [];
  for (const rawAddOn of item.addOns) {
    const addOnCandidates = matchAddOnInBrand(rawAddOn, resolvedBrand);
    if (addOnCandidates.length === 1) {
      resolvedAddOns.push(addOnCandidates[0]);
    } else {
      unmatchedAddOnTexts.push(rawAddOn);
    }
  }

  const addOnsTotal = resolvedAddOns.reduce((sum, a) => sum + a.price, 0);
  const amount = drink.prices[size ?? "M"] + addOnsTotal;

  const noteParts = [item.note, ...unmatchedAddOnTexts.map((t) => `加${t}(未確認是否為本店加料,請自行調整金額)`)].filter(
    (part) => part !== ""
  );

  return {
    ok: true,
    index,
    draft: {
      brandName: resolvedBrand.name,
      brandIcon: resolvedBrand.icon,
      brandSlug: resolvedBrand.slug,
      drinkName: drink.name,
      drinkId: drink.id,
      size,
      amount,
      note: noteParts.join("、"),
      addOns: resolvedAddOns,
    },
  };
}

function describeExtractedItem(item: ExtractedDrink): string {
  let text = item.drinkName;
  if (item.size) text += `(${item.size === "M" ? "中杯" : "大杯"})`;
  if (item.addOns.length > 0) text += `,加料:${item.addOns.join("、")}`;
  if (item.note) text += `,備註:${item.note}`;
  return text;
}

function describeFailure(f: MatchFailure): string {
  if (f.reason === "brand_not_found") {
    return `我找不到「${f.item.brandName}」這個品牌,你剛剛說的是「${describeExtractedItem(f.item)}」,可以確認一下正確的品牌名稱嗎?`;
  }
  if (f.reason === "not_found") {
    return `我找不到符合「${f.drinkName}」的飲料,可以確認一下品牌或完整的飲料名稱嗎?`;
  }
  if (f.reason === "ambiguous") {
    return `找到好幾個可能符合「${f.drinkName}」的選項:\n${f.options.join("\n")}\n請問是哪一個?`;
  }
  return `「${f.drinkLabel}」有中杯跟大杯兩種,請問你是要哪一種?`;
}

function describeFailureShort(f: MatchFailure): string {
  if (f.reason === "brand_not_found") {
    return `找不到品牌「${f.item.brandName}」(你說的是「${describeExtractedItem(f.item)}」)`;
  }
  if (f.reason === "not_found") {
    return `「${f.drinkName}」找不到符合的飲料`;
  }
  if (f.reason === "ambiguous") {
    return `「${f.drinkName}」有好幾個可能的選項:\n${f.options.join("\n")}`;
  }
  return `「${f.drinkLabel}」有中杯跟大杯兩種,不確定是哪一種`;
}
