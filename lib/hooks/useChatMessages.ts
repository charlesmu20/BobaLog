"use client";
import { useState, useRef, useEffect } from "react";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "@/lib/firebase";
import { resizeImageToBase64, type EncodedImage } from "@/lib/image-utils";

export type ChatMessage = {
  id: string;
  uid: string;
  role: "user" | "model";
  text: string;
  createdAt: number;
  imageUrl?: string;
  draft?: {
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
  success?: {
    brandName: string;
    brandIcon: string;
    drinkName: string;
    amount: number;
  };
  recommendation?: {
    brandName: string;
    brandIcon: string;
    brandSlug: string;
    drinkName: string;
    drinkId: string;
    reason: string;
  };
  multiplePicks?: {
    brandName: string;
    brandIcon: string;
    brandSlug: string;
    drinkName: string;
    drinkId: string;
  }[];
  multiplePicksReason?: string;
  multiplePicksHasMore?: boolean;
};

type ChatAssistantResponse =
  | { domain: "log"; type: "question"; text: string }
  | { domain: "log"; type: "drafts"; drafts: DraftItem[] }
  | { domain: "recommend"; type: "reply"; text: string }
  | {
      domain: "recommend";
      type: "recommendation";
      brand: { name: string; icon: string; slug: string };
      drink: { id: string; name: string };
      reason: string;
    }
  | {
      domain: "recommend";
      type: "multiplePicks";
      picks: { brand: { name: string; icon: string; slug: string }; drink: { id: string; name: string } }[];
      reason?: string;
      hasMore: boolean;
    }
  | { domain: "recommend"; type: "clarify"; text: string; tasteOptions: string[] }
  | { domain: "chat"; type: "reply"; text: string };

function getBrowserLocation(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => {
        resolve(null);
      },
      { timeout: 5000, maximumAge: 5 * 60 * 1000 }
    );
  });
}

type DraftItem = {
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

function buildModelMessage(uid: string, fields: Omit<ChatMessage, "id" | "uid" | "role" | "createdAt">): ChatMessage {
  return { id: crypto.randomUUID(), uid, role: "model", createdAt: Date.now(), ...fields };
}

function revokeMessageImages(list: ChatMessage[]) {
  list.forEach((m) => {
    if (m.imageUrl) URL.revokeObjectURL(m.imageUrl);
  });
}

export function useChatMessages(uid: string | null) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailed, setLastFailed] = useState<{ text: string; image?: File | null } | null>(null);
  const [confirmingIds, setConfirmingIds] = useState<Set<string>>(new Set());
  const [confirmErrors, setConfirmErrors] = useState<Record<string, string>>({});
  const messagesRef = useRef<ChatMessage[]>([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    return () => revokeMessageImages(messagesRef.current);
  }, []);

  function replaceMessage(messageId: string, replacement: ChatMessage) {
    setMessages((prev) => [...prev.filter((m) => m.id !== messageId), replacement]);
  }

  async function runAssistantCall(trimmed: string, image?: File | null) {
    if (!uid) return;
    setSending(true);
    setError(null);
    try {
      const history = messagesRef.current.map((m) => ({ role: m.role, text: m.text }));

      let encodedImage: EncodedImage | undefined;
      if (image) {
        try {
          encodedImage = await resizeImageToBase64(image);
        } catch (err) {
          console.error("照片讀取/壓縮失敗", err);
          setError("這張照片沒辦法讀取,可能是檔案損壞或格式特殊,換一張照片再試試看。");
          setLastFailed(null);
          return;
        }
      }

      const location = await getBrowserLocation();

      const chatAssistant = httpsCallable<
        {
          message: string;
          history: typeof history;
          image?: EncodedImage;
          location?: { lat: number; lng: number };
        },
        ChatAssistantResponse
      >(functions, "chatAssistant");
      const result = await chatAssistant({
        message: trimmed,
        history,
        image: encodedImage,
        location: location ?? undefined,
      });
      const data = result.data;

      if (data.domain === "log" && data.type === "drafts") {
        const draftMessages: ChatMessage[] = data.drafts.map((d) => {
          const sizeLabel = d.size ? `(${d.size === "M" ? "中杯" : "大杯"})` : "";
          const addOnsLabel = d.addOns.length > 0 ? `,加${d.addOns.map((a) => a.name).join("、")}` : "";
          return buildModelMessage(uid, {
            text: `幫你整理好了:${d.brandName} ${d.drinkName}${sizeLabel}${addOnsLabel} $${d.amount}`,
            draft: d,
          });
        });
        setMessages((prev) => [...prev, ...draftMessages]);
      } else if (data.domain === "recommend" && data.type === "recommendation") {
        const { brand, drink, reason } = data;
        setMessages((prev) => [
          ...prev,
          buildModelMessage(uid, {
            text: reason,
            recommendation: {
              brandName: brand.name,
              brandIcon: brand.icon,
              brandSlug: brand.slug,
              drinkName: drink.name,
              drinkId: drink.id,
              reason,
            },
          }),
        ]);
      } else if (data.domain === "recommend" && data.type === "multiplePicks") {
        const picks = data.picks;
        const reason = data.reason;
        const hasMore = data.hasMore;
        const lines = picks.map((p, i) => `${i + 1}. ${p.brand.name} - ${p.drink.name}`);
        const text = reason
          ? `這裡有幾個選擇:\n${lines.join("\n")}\n\n${reason}`
          : `好的,那幫你隨便選了幾款:\n${lines.join("\n")}`;
        setMessages((prev) => [
          ...prev,
          buildModelMessage(uid, {
            text,
            multiplePicks: picks.map((p) => ({
              brandName: p.brand.name,
              brandIcon: p.brand.icon,
              brandSlug: p.brand.slug,
              drinkName: p.drink.name,
              drinkId: p.drink.id,
            })),
            multiplePicksReason: reason,
            multiplePicksHasMore: hasMore,
          }),
        ]);
      } else {
        const text = data.text;
        setMessages((prev) => [...prev, buildModelMessage(uid, { text })]);
      }
      setLastFailed(null);
    } catch (err) {
      console.error("聊天訊息呼叫chatAssistant失敗", err);
      setError("不好意思,剛剛出了點問題,可以再試一次嗎?");
      setLastFailed({ text: trimmed, image });
    } finally {
      setSending(false);
    }
  }

  async function sendMessage(text: string, image?: File | null) {
    const trimmed = text.trim();
    if (!uid || (!trimmed && !image)) return;

    const imagePreviewUrl = image ? URL.createObjectURL(image) : undefined;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      uid,
      role: "user",
      text: trimmed,
      imageUrl: imagePreviewUrl,
      createdAt: Date.now(),
    };
    setMessages((prev) => [...prev, userMessage]);

    await runAssistantCall(trimmed, image);
  }

  async function retryLastMessage() {
    if (!lastFailed) return;
    await runAssistantCall(lastFailed.text, lastFailed.image);
  }

  function resetChat() {
    revokeMessageImages(messagesRef.current);
    setMessages([]);
    setError(null);
    setLastFailed(null);
    setConfirmingIds(new Set());
    setConfirmErrors({});
  }

  function cancelDraft(message: ChatMessage) {
    if (!uid) return;
    replaceMessage(message.id, buildModelMessage(uid, { text: "好的,這筆先不記了,需要的話隨時再跟我說。" }));
  }

  function reportWrongDraft(message: ChatMessage) {
    if (!uid) return;
    replaceMessage(
      message.id,
      buildModelMessage(uid, { text: "好的,不好意思配錯了,可以再跟我說一次正確的品牌或飲料嗎?" })
    );
  }

  async function confirmDraft(message: ChatMessage, amount: number, date: string, note: string) {
    if (!uid || !message.draft) return;
    if (confirmingIds.has(message.id)) return;

    setConfirmingIds((prev) => new Set(prev).add(message.id));
    setConfirmErrors((prev) => {
      if (!(message.id in prev)) return prev;
      const next = { ...prev };
      delete next[message.id];
      return next;
    });

    const { brandName, brandIcon, brandSlug, drinkName, drinkId, size, addOns } = message.draft;

    try {
      await addDoc(collection(db, "logs"), {
        uid,
        brand: brandName,
        drink: drinkName,
        brandSlug: brandSlug ?? null,
        drinkId: drinkId ?? null,
        size,
        amount,
        date,
        note,
        addOns,
        createdAt: serverTimestamp(),
      });

      replaceMessage(
        message.id,
        buildModelMessage(uid, {
          text: `已經記錄:${brandName} ${drinkName} $${amount}`,
          success: { brandName, brandIcon, drinkName, amount },
        })
      );
    } catch (err) {
      console.error("確認記帳寫入logs失敗", err);
      setConfirmErrors((prev) => ({ ...prev, [message.id]: "不好意思,記錄失敗了,可以再試一次嗎?" }));
    } finally {
      setConfirmingIds((prev) => {
        const next = new Set(prev);
        next.delete(message.id);
        return next;
      });
    }
  }

  return {
    messages,
    sendMessage,
    sending,
    error,
    canRetry: lastFailed !== null,
    retryLastMessage,
    confirmDraft,
    confirmingIds,
    confirmErrors,
    cancelDraft,
    reportWrongDraft,
    resetChat,
  };
}
