
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { defineSecret } from "firebase-functions/params";
import * as logger from "firebase-functions/logger";
import { algoliasearch } from "algoliasearch";

const ALGOLIA_APP_ID = "5873XNQFPF";
export const ALGOLIA_WRITE_API_KEY = defineSecret("ALGOLIA_WRITE_API_KEY");
const ALGOLIA_DRINKS_INDEX = "drinks";

type DrinkDoc = {
  name: string;
  category?: string | null;
  note?: string | null;
  prices: { M: number; L: number };
};

type BrandDoc = {
  name?: string;
  icon?: string;
};

export const onDrinkWrittenSyncAlgolia = onDocumentWritten(
  {
    document: "brands/{slug}/drinks/{drinkId}",
    region: "asia-east1",
    secrets: [ALGOLIA_WRITE_API_KEY],
  },
  async (event) => {
    const { slug, drinkId } = event.params;
    const client = algoliasearch(ALGOLIA_APP_ID, ALGOLIA_WRITE_API_KEY.value());

    const afterSnap = event.data?.after;

    if (!afterSnap || !afterSnap.exists) {
      try {
        await client.deleteObject({ indexName: ALGOLIA_DRINKS_INDEX, objectID: drinkId });
      } catch (err) {
        logger.error("同步刪除Algolia飲料記錄失敗", { slug, drinkId, err });
      }
      return;
    }

    const drinkData = afterSnap.data() as DrinkDoc;

    const brandSnap = await afterSnap.ref.firestore.collection("brands").doc(slug).get();
    const brandData = brandSnap.data() as BrandDoc | undefined;

    try {
      await client.saveObject({
        indexName: ALGOLIA_DRINKS_INDEX,
        body: {
          objectID: drinkId,
          name: drinkData.name,
          brandSlug: slug,
          brandName: brandData?.name ?? "",
          brandIcon: brandData?.icon ?? "",
        },
      });
    } catch (err) {
      logger.error("同步飲料資料到Algolia失敗", { slug, drinkId, err });
    }
  }
);
