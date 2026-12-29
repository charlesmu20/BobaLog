
import { HttpsError } from "firebase-functions/v2/https";
import type { Firestore } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import type { DrinkDiffItem, AddOnDiffItem } from "./compareMenuPhoto";
import { type AppliedChange, computeDrinkId } from "./menuReportTypes";

export async function applyMenuReportChanges(
  db: Firestore,
  reportId: string,
  approvedDiffIds: string[]
): Promise<{ appliedCount: number }> {
  const reportRef = db.collection("menuReports").doc(reportId);

  return db.runTransaction(async (tx) => {
    const reportSnap = await tx.get(reportRef);
    if (!reportSnap.exists) {
      throw new HttpsError("not-found", "找不到這筆回報");
    }
    const report = reportSnap.data() as {
      brandSlug?: string;
      status?: string;
      aiDiff?: { drinks: DrinkDiffItem[]; addOns: AddOnDiffItem[] };
    };
    if (!report.brandSlug || !report.aiDiff) {
      throw new HttpsError("failed-precondition", "這筆回報沒有AI比對結果,無法套用");
    }
    if (report.status === "applied") {
      throw new HttpsError("failed-precondition", "這筆回報已經套用過了");
    }

    const brandRef = db.collection("brands").doc(report.brandSlug);
    const brandSnap = await tx.get(brandRef);
    if (!brandSnap.exists) {
      throw new HttpsError("not-found", "找不到對應的品牌資料");
    }
    const brandData = brandSnap.data() as { addOns?: { name: string; price: number }[] };
    const addOns = [...(brandData.addOns ?? [])];

    const approvedSet = new Set(approvedDiffIds);
    const appliedChanges: AppliedChange[] = [];
    let drinkCountDelta = 0;

    for (const diff of report.aiDiff.drinks) {
      if (!approvedSet.has(diff.diffId)) continue;

      if (diff.type === "newItem") {
        const drinkId = computeDrinkId(report.brandSlug, diff.name);
        tx.set(brandRef.collection("drinks").doc(drinkId), {
          name: diff.name,
          category: null,
          note: diff.note ?? null,
          prices: diff.extractedPrices,
        });
        drinkCountDelta += 1;
        appliedChanges.push({
          diffId: diff.diffId,
          kind: "drink",
          type: "newItem",
          name: diff.name,
          drinkId,
          previousState: null,
          reverted: false,
        });
      } else if (diff.type === "priceMismatch" && diff.drinkId) {
        tx.update(brandRef.collection("drinks").doc(diff.drinkId), {
          prices: diff.extractedPrices,
        });
        appliedChanges.push({
          diffId: diff.diffId,
          kind: "drink",
          type: "priceMismatch",
          name: diff.name,
          drinkId: diff.drinkId,
          previousState: { prices: diff.currentPrices },
          reverted: false,
        });
      } else if (diff.type === "possiblyRemoved" && diff.drinkId) {
        tx.delete(brandRef.collection("drinks").doc(diff.drinkId));
        drinkCountDelta -= 1;
        appliedChanges.push({
          diffId: diff.diffId,
          kind: "drink",
          type: "possiblyRemoved",
          name: diff.name,
          drinkId: diff.drinkId,
          previousState: {
            name: diff.name,
            category: diff.category ?? null,
            note: diff.note ?? null,
            prices: diff.currentPrices,
          },
          reverted: false,
        });
      }
    }

    for (const diff of report.aiDiff.addOns) {
      if (!approvedSet.has(diff.diffId)) continue;

      if (diff.type === "newItem") {
        addOns.push({ name: diff.name, price: diff.extractedPrice as number });
        appliedChanges.push({
          diffId: diff.diffId,
          kind: "addOn",
          type: "newItem",
          name: diff.name,
          previousState: null,
          reverted: false,
        });
      } else if (diff.type === "priceMismatch") {
        const idx = addOns.findIndex((a) => a.name === diff.name);
        if (idx >= 0) {
          const previousPrice = addOns[idx].price;
          addOns[idx] = { name: diff.name, price: diff.extractedPrice as number };
          appliedChanges.push({
            diffId: diff.diffId,
            kind: "addOn",
            type: "priceMismatch",
            name: diff.name,
            previousState: { price: previousPrice },
            reverted: false,
          });
        }
      } else if (diff.type === "possiblyRemoved") {
        const idx = addOns.findIndex((a) => a.name === diff.name);
        if (idx >= 0) {
          const previousPrice = addOns[idx].price;
          addOns.splice(idx, 1);
          appliedChanges.push({
            diffId: diff.diffId,
            kind: "addOn",
            type: "possiblyRemoved",
            name: diff.name,
            previousState: { name: diff.name, price: previousPrice },
            reverted: false,
          });
        }
      }
    }

    if (appliedChanges.length === 0) {
      throw new HttpsError("invalid-argument", "沒有核准任何項目可以套用");
    }

    tx.update(brandRef, {
      addOns,
      ...(drinkCountDelta !== 0 ? { drinkCount: FieldValue.increment(drinkCountDelta) } : {}),
    });

    tx.update(reportRef, {
      status: "applied",
      appliedChanges: FieldValue.arrayUnion(...appliedChanges),
      appliedAt: FieldValue.serverTimestamp(),
    });

    return { appliedCount: appliedChanges.length };
  });
}
