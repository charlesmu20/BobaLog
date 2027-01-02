
import { GoogleGenAI } from "@google/genai";
import * as logger from "firebase-functions/logger";
import type { ChatTurn } from "../gemini";
import {
  CREATE_LOG_DRAFT_DECLARATION,
  LOG_SYSTEM_INSTRUCTION,
  buildExtractedDrinksFromCalls,
  type ChatImage,
  type ExtractedDrink,
} from "../chatLog/extractLogDraft";
import {
  EXTRACT_INTENT_DECLARATION,
  EXTRACT_INTENT_SYSTEM_INSTRUCTION,
  buildRecommendIntentFromArgs,
  type RecommendIntentResult,
} from "../recommend/recommendGemini";

export type RouteResult =
  | { type: "log"; items: ExtractedDrink[] }
  | { type: "recommend"; intent: Extract<RecommendIntentResult, { type: "intent" }> }
  | { type: "reply"; text: string };

const ROUTING_SYSTEM_INSTRUCTION =
  "你是BobaLog這個手搖飲紀錄App裡的小幫手,同時身兼兩個身分:幫使用者記錄剛喝過(或想記錄)的" +
  "飲料,或是幫使用者推薦想喝的飲料。你手上有兩個工具:create_log_draft(記帳用)、" +
  "extract_recommend_intent(推薦飲料用)。請先判斷使用者這句話(可能還附了一張照片)屬於" +
  "哪一種,再照該工具底下列出的詳細規則去呼叫:\n" +
  "- 使用者在描述一杯剛喝過(或想記錄)的飲料,或傳了收據/飲料照片,屬於記帳,呼叫create_log_draft。\n" +
  "- 使用者在問要喝什麼、想要推薦、或在回答你之前問的口味/品牌問題,屬於推薦飲料," +
  "呼叫extract_recommend_intent。\n" +
  "- 【重要】這句話「本身」的內容如果已經很明確屬於其中一種(例如清楚提到了具體品牌+飲料," +
  "語氣像在陳述已經喝過/要記一筆),就算你自己上一輪問的是推薦相關的問題,也要切去呼叫" +
  "記帳的工具,不要被上一輪的脈絡綁住;反過來也一樣——使用者這句話清楚在問推薦、或在回答你" +
  "推薦相關的提問,就算你上一輪在聊記帳,也要切去推薦,不要被上一輪的脈絡綁住。\n" +
  "- 只有這句話本身語意不夠具體(例如很短、單獨看不出屬於哪一種)時,才參考對話紀錄裡" +
  "你自己上一輪問了什麼,順著那個方向判斷這句話在回答哪一邊。\n" +
  "- 如果這句話跟記帳、推薦都無關(打招呼、問別的事情),兩個工具都不要呼叫,直接用自然、" +
  "簡短、親切的語氣回覆文字就好,不要用任何markdown語法。\n\n" +
  "=== 記帳(create_log_draft)詳細規則 ===\n" +
  LOG_SYSTEM_INSTRUCTION +
  "\n\n=== 推薦飲料(extract_recommend_intent)詳細規則 ===\n" +
  EXTRACT_INTENT_SYSTEM_INSTRUCTION;

function buildBrandListInstruction(brandNames: string[]): string {
  if (brandNames.length === 0) return "";
  return (
    "\n\n=== 資料庫目前實際有的品牌清單 ===\n" +
    brandNames.join("、") +
    "\n上面這份是資料庫裡真正存在的品牌,不是舉例。如果使用者描述的品牌、或照片上讀到的店名," +
    "其實就是清單裡某一個品牌的外文名稱、英文縮寫、簡稱,或你認得這是同一家真實連鎖店只是" +
    "寫法不同,而你有把握是同一家店,請把brandName直接填成清單裡登記的那個正式名稱;" +
    "如果清單裡看不出有哪個對得上,就照使用者原本講的、或照片上讀到的文字填," +
    "不要勉強選一個你沒把握的品牌硬套上去。"
  );
}

export async function routeMessage(
  apiKey: string,
  message: string,
  history: ChatTurn[],
  image?: ChatImage,
  brandNames: string[] = []
): Promise<RouteResult> {
  const ai = new GoogleGenAI({ apiKey });

  const userParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (message) userParts.push({ text: message });
  if (image) userParts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });

  const contents = [
    ...history.map((turn) => ({ role: turn.role, parts: [{ text: turn.text }] })),
    { role: "user" as const, parts: userParts },
  ];

  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents,
    config: {
      systemInstruction: ROUTING_SYSTEM_INSTRUCTION + buildBrandListInstruction(brandNames),
      tools: [{ functionDeclarations: [CREATE_LOG_DRAFT_DECLARATION, EXTRACT_INTENT_DECLARATION] }],
    },
  });

  const logCalls = response.functionCalls?.filter((c) => c.name === "create_log_draft" && c.args) ?? [];
  if (logCalls.length > 0) {
    const items = buildExtractedDrinksFromCalls(logCalls);
    logger.info("[路由]判定為記帳", { message, itemCount: items.length });
    return { type: "log", items };
  }

  const recommendCall = response.functionCalls?.find((c) => c.name === "extract_recommend_intent" && c.args);
  if (recommendCall) {
    const intent = buildRecommendIntentFromArgs(
      recommendCall.args as {
        keywords?: string[];
        brandName?: string;
        mentionedLocation?: string;
        nearbyBrandNames?: string[];
        noPreference?: boolean;
      }
    );
    logger.info("[路由]判定為推薦", { message, intent });
    return { type: "recommend", intent };
  }

  const text = response.text?.trim() || "不好意思,我沒聽懂,可以換個方式說說看嗎?";
  logger.info("[路由]兩邊都無關,直接回覆文字", { message });
  return { type: "reply", text };
}
