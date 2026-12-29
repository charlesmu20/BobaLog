"use client";
import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Sparkles, Check, ArrowRight, User } from "lucide-react";
import type { ChatMessage } from "@/lib/hooks/useChatMessages";
import BrandIcon from "@/components/brand-icon";
import { toDateString } from "@/lib/history-utils";
import TypewriterText from "@/components/chat/typewriter-text";
import { Avatar as UserAvatarRoot, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

export function Avatar() {
  return (
    <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#D98A44] to-[#B2612A] shadow-sm">
      <Sparkles className="size-3.5 text-white" />
    </div>
  );
}

function UserAvatar({ photoURL }: { photoURL?: string | null }) {
  return (
    <UserAvatarRoot className="size-7 shrink-0 shadow-sm">
      <AvatarImage src={photoURL ?? undefined} alt="你的頭像" />
      <AvatarFallback className="bg-gradient-to-br from-[#D98A44] to-[#B2612A]">
        <User className="size-3.5 text-white" />
      </AvatarFallback>
    </UserAvatarRoot>
  );
}

export function bubbleMotion(isUser: boolean) {
  return {
    initial: { opacity: 0, y: 8, x: isUser ? 12 : -12 },
    animate: { opacity: 1, y: 0, x: 0 },
    transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] as const },
  };
}

function formatMessageTime(createdAt: number): string {
  const d = new Date(createdAt);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ChatMessageItem({
  message,
  userPhotoURL,
  onConfirm,
  isConfirming,
  confirmError,
  onCancel,
  onWrong,
  onQuickReply,
  quickReplyDisabled,
  showTimestamp,
  onNavigate,
}: {
  message: ChatMessage;
  userPhotoURL?: string | null;
  onConfirm: (message: ChatMessage, amount: number, date: string, note: string) => void;
  isConfirming: boolean;
  confirmError?: string;
  onCancel: (message: ChatMessage) => void;
  onWrong: (message: ChatMessage) => void;
  onQuickReply: (text: string) => void;
  quickReplyDisabled: boolean;
  showTimestamp: boolean;
  onNavigate: () => void;
}) {
  let content: React.ReactNode;

  if (message.role === "user") {
    content = (
      <motion.div {...bubbleMotion(true)} className="flex items-end justify-end gap-2">
        <div className="max-w-[80%] overflow-hidden rounded-2xl rounded-br-md bg-gradient-to-br from-[#D98A44] to-[#B2612A] text-sm text-white shadow-md">
          {message.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={message.imageUrl} alt="使用者傳送的照片" className="max-h-48 w-full object-cover" />
          )}
          {message.text && <div className="whitespace-pre-line px-4 py-2.5">{message.text}</div>}
        </div>
        <UserAvatar photoURL={userPhotoURL} />
      </motion.div>
    );
  } else if (message.draft) {
    content = (
      <DraftCard
        message={message}
        onConfirm={onConfirm}
        isConfirming={isConfirming}
        confirmError={confirmError}
        onCancel={onCancel}
        onWrong={onWrong}
      />
    );
  } else if (message.success) {
    content = <SuccessBubble success={message.success} />;
  } else if (message.recommendation) {
    content = <RecommendationCard recommendation={message.recommendation} onNavigate={onNavigate} />;
  } else if (message.multiplePicks) {
    content = (
      <MultiplePicksCards
        picks={message.multiplePicks}
        reason={message.multiplePicksReason}
        hasMore={message.multiplePicksHasMore}
        onQuickReply={onQuickReply}
        quickReplyDisabled={quickReplyDisabled}
        onNavigate={onNavigate}
      />
    );
  } else {
    content = (
      <motion.div {...bubbleMotion(false)} className="flex items-end justify-start gap-2">
        <Avatar />
        <div className="max-w-[80%] whitespace-pre-line rounded-2xl rounded-bl-md bg-white px-4 py-2.5 text-sm text-[#3C332B] shadow-sm ring-1 ring-black/5">
          <TypewriterText text={message.text} />
        </div>
      </motion.div>
    );
  }

  const isUser = message.role === "user";
  return (
    <div className="group">
      {content}
      {showTimestamp && (
        <div className={`flex ${isUser ? "justify-end pr-9" : "justify-start pl-9"}`}>
          <span className="text-[11px] text-[#8A7A63]/70 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            {formatMessageTime(message.createdAt)}
          </span>
        </div>
      )}
    </div>
  );
}

function SuccessBubble({ success }: { success: NonNullable<ChatMessage["success"]> }) {
  return (
    <motion.div {...bubbleMotion(false)} className="flex items-center gap-2">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#4E8F5C] shadow-sm">
        <Check className="size-4 text-white" strokeWidth={3} />
      </div>
      <div className="flex items-center gap-2 rounded-full bg-[#EAF4EC] py-2 pl-2 pr-4 ring-1 ring-[#4E8F5C]/20">
        <BrandIcon name={success.brandName} icon={success.brandIcon} size="w-6 h-6" />
        <p className="text-sm text-[#2F5D3A]">
          <span className="font-bold">{success.drinkName}</span> 已記錄・${success.amount}
        </p>
      </div>
    </motion.div>
  );
}

function RecommendationCard({
  recommendation,
  onNavigate,
}: {
  recommendation: NonNullable<ChatMessage["recommendation"]>;
  onNavigate: () => void;
}) {
  return (
    <motion.div {...bubbleMotion(false)} className="flex items-end justify-start gap-2">
      <Avatar />
      <div className="w-64 rounded-2xl bg-white p-3.5 shadow-lg ring-1 ring-black/5">
        <div className="flex items-center gap-2">
          <BrandIcon name={recommendation.brandName} icon={recommendation.brandIcon} size="w-8 h-8" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#3C332B]">
              {recommendation.brandName} {recommendation.drinkName}
            </p>
          </div>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#8A7A63]">{recommendation.reason}</p>

        <Link
          href={`/brand/${recommendation.brandSlug}/drink/${recommendation.drinkId}`}
          onClick={onNavigate}
          className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1 rounded-full bg-gradient-to-br from-[#D98A44] to-[#B2612A] py-1.5 text-sm font-bold text-white shadow-md transition hover:brightness-110 active:brightness-95"
        >
          看看這杯
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </motion.div>
  );
}

function MultiplePicksCards({
  picks,
  reason,
  hasMore,
  onQuickReply,
  quickReplyDisabled,
  onNavigate,
}: {
  picks: NonNullable<ChatMessage["multiplePicks"]>;
  reason?: string;
  hasMore?: boolean;
  onQuickReply: (text: string) => void;
  quickReplyDisabled: boolean;
  onNavigate: () => void;
}) {
  return (
    <motion.div {...bubbleMotion(false)} className="flex items-end justify-start gap-2">
      <Avatar />
      <div className="w-64 rounded-2xl rounded-bl-md bg-white p-3.5 shadow-lg ring-1 ring-black/5">
        {reason && <p className="mb-2.5 text-xs leading-relaxed text-[#8A7A63]">{reason}</p>}
        <div className="flex flex-col gap-2">
          {picks.map((pick, i) => (
            <div
              key={`${pick.brandSlug}-${pick.drinkId}-${i}`}
              className="flex items-center gap-2 rounded-xl bg-[#F6F2EA] p-2"
            >
              <BrandIcon name={pick.brandName} icon={pick.brandIcon} size="w-7 h-7" />
              <p className="min-w-0 flex-1 truncate text-sm font-bold text-[#3C332B]">
                {pick.brandName} {pick.drinkName}
              </p>
              <Link
                href={`/brand/${pick.brandSlug}/drink/${pick.drinkId}`}
                onClick={onNavigate}
                className="flex shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#D98A44] to-[#B2612A] p-1.5 text-white shadow-md transition hover:brightness-110 active:brightness-95"
              >
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ))}
        </div>
        {hasMore && (
          <button
            onClick={() => onQuickReply("我想看看其他選項")}
            disabled={quickReplyDisabled}
            className="mt-2.5 w-full cursor-pointer rounded-full py-1.5 text-xs font-medium text-[#B2612A] ring-1 ring-[#B2612A]/30 transition-colors hover:bg-[#B2612A]/5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            看看其他選項
          </button>
        )}
      </div>
    </motion.div>
  );
}

function DraftCard({
  message,
  onConfirm,
  isConfirming,
  confirmError,
  onCancel,
  onWrong,
}: {
  message: ChatMessage;
  onConfirm: (message: ChatMessage, amount: number, date: string, note: string) => void;
  isConfirming: boolean;
  confirmError?: string;
  onCancel: (message: ChatMessage) => void;
  onWrong: (message: ChatMessage) => void;
}) {
  const draft = message.draft!;
  const [amount, setAmount] = useState(String(draft.amount));
  const [date, setDate] = useState(toDateString(new Date()));
  const [note, setNote] = useState(draft.note);

  const sizeLabel = draft.size === "M" ? "中杯" : draft.size === "L" ? "大杯" : null;
  const addOnsLabel = draft.addOns.length > 0 ? draft.addOns.map((a) => a.name).join("、") : null;

  const parsedAmount = Number(amount);
  const isAmountValid = amount.trim() !== "" && Number.isFinite(parsedAmount) && parsedAmount > 0;

  return (
    <motion.div {...bubbleMotion(false)} className="flex items-end justify-start gap-2">
      <Avatar />
      <div className="w-64 rounded-2xl bg-white p-3.5 shadow-lg ring-1 ring-black/5">
        <div className="flex items-center gap-2">
          <BrandIcon name={draft.brandName} icon={draft.brandIcon} size="w-8 h-8" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#3C332B]">
              {draft.brandName} {draft.drinkName}
            </p>
            {(sizeLabel || addOnsLabel) && (
              <p className="text-xs text-[#8A7A63]">
                {sizeLabel}
                {sizeLabel && addOnsLabel && "・"}
                {addOnsLabel && `加${addOnsLabel}`}
              </p>
            )}
          </div>
        </div>

        <div
          className={`mt-2.5 flex items-center gap-2 rounded-xl bg-[#F6F2EA] px-3 py-1.5 ring-1 focus-within:ring-2 focus-within:ring-[#C9732F]/40 ${
            isAmountValid ? "ring-black/5" : "ring-red-400"
          }`}
        >
          <span className="shrink-0 text-xs font-medium text-[#8A7A63]">金額</span>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>
        {!isAmountValid && <p className="mt-1 text-xs text-red-500">請輸入大於0的金額</p>}

        <div className="mt-2 flex items-center gap-2 rounded-xl bg-[#F6F2EA] px-3 py-1.5 ring-1 ring-black/5 focus-within:ring-2 focus-within:ring-[#C9732F]/40">
          <span className="shrink-0 text-xs font-medium text-[#8A7A63]">日期</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="備註:甜度、冰塊..."
          className="mt-2 w-full rounded-xl bg-[#F6F2EA] px-2.5 py-1.5 text-sm outline-none ring-1 ring-black/5 focus:ring-2 focus:ring-[#C9732F]/40"
        />

        <div className="mt-2.5 flex gap-2">
          <button
            onClick={() => onCancel(message)}
            disabled={isConfirming}
            className="flex-1 cursor-pointer rounded-full py-1.5 text-xs font-medium text-[#8A7A63] ring-1 ring-black/10 transition-colors hover:bg-black/[0.03] disabled:cursor-not-allowed disabled:opacity-40"
          >
            取消
          </button>
          <button
            onClick={() => onWrong(message)}
            disabled={isConfirming}
            className="flex-1 cursor-pointer rounded-full py-1.5 text-xs font-medium text-[#8A7A63] ring-1 ring-black/10 transition-colors hover:bg-black/[0.03] disabled:cursor-not-allowed disabled:opacity-40"
          >
            這不對
          </button>
        </div>
        {confirmError && <p className="mt-1.5 text-xs text-red-500">{confirmError}</p>}
        <button
          onClick={() => onConfirm(message, parsedAmount, date, note)}
          disabled={!isAmountValid || isConfirming}
          className="mt-1.5 w-full cursor-pointer rounded-full bg-gradient-to-br from-[#D98A44] to-[#B2612A] py-1.5 text-sm font-bold text-white shadow-md transition hover:brightness-110 active:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isConfirming ? "記錄中..." : "確認記帳"}
        </button>
      </div>
    </motion.div>
  );
}
