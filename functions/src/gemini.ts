import { defineSecret } from "firebase-functions/params";

export const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

export type ChatTurn = { role: "user" | "model"; text: string };
