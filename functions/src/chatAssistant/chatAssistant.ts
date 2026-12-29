
import type { Firestore } from "firebase-admin/firestore";
import type { ChatTurn } from "../gemini";
import { routeMessage } from "./routeMessage";
import type { ChatImage } from "../chatLog/extractLogDraft";
import { resolveLogDraftFromItems, type ChatLogResult } from "../chatLog/chatLog";
import { resolveRecommendChatFromIntent, type RecommendChatResult } from "../recommend/recommendCoordinator";
import { loadCatalog } from "../catalog";

export type ChatAssistantResult =
  | ({ domain: "log" } & ChatLogResult)
  | ({ domain: "recommend" } & RecommendChatResult)
  | { domain: "chat"; type: "reply"; text: string };

export async function resolveChatAssistant(
  db: Firestore,
  geminiApiKey: string,
  placesApiKey: string,
  message: string,
  history: ChatTurn[],
  userLocation: { lat: number; lng: number } | null,
  image?: ChatImage
): Promise<ChatAssistantResult> {
  const catalog = await loadCatalog(db);
  const brandNames = catalog.map((b) => b.name);
  const routed = await routeMessage(geminiApiKey, message, history, image, brandNames);

  if (routed.type === "log") {
    const result = await resolveLogDraftFromItems(db, routed.items);
    return { domain: "log", ...result };
  }

  if (routed.type === "recommend") {
    const result = await resolveRecommendChatFromIntent(
      db,
      geminiApiKey,
      placesApiKey,
      message,
      history,
      userLocation,
      routed.intent
    );
    return { domain: "recommend", ...result };
  }

  return { domain: "chat", type: "reply", text: routed.text };
}
