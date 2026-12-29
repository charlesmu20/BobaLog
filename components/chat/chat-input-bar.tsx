"use client";
import { forwardRef, useRef } from "react";
import { Send, Camera, X } from "lucide-react";

const ChatInputBar = forwardRef<HTMLInputElement, {
  input: string;
  onInputChange: (value: string) => void;
  onSend: () => void;
  sending: boolean;
  pendingImagePreview: string | null;
  onImageSelect: (file: File) => void;
  onImageClear: () => void;
  onQuickAction: (text: string) => void;
}>(function ChatInputBar(
  {
    input,
    onInputChange,
    onSend,
    sending,
    pendingImagePreview,
    onImageSelect,
    onImageClear,
    onQuickAction,
  },
  ref
) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canSend = !sending && (input.trim() !== "" || !!pendingImagePreview);

  return (
    <div className="border-t border-black/10 bg-white p-3">
      {pendingImagePreview && (
        <div className="relative mb-2 inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element -- 這是選完照片當下的本機縮圖預覽
              (URL.createObjectURL產生的blob網址),next/image的優化流程沒辦法處理blob網址 */}
          <img
            src={pendingImagePreview}
            alt="待送出的照片"
            className="h-16 w-16 rounded-xl object-cover ring-1 ring-black/10"
          />
          <button
            type="button"
            onClick={onImageClear}
            aria-label="移除照片"
            className="absolute -right-1.5 -top-1.5 flex size-5 cursor-pointer items-center justify-center rounded-full bg-[#3C332B] text-white shadow transition-colors hover:bg-black"
          >
            <X className="size-3" />
          </button>
        </div>
      )}

      <div className="mb-2 flex gap-2">
        <button
          type="button"
          onClick={() => onQuickAction("我要記帳")}
          disabled={sending}
          className="flex-shrink-0 cursor-pointer rounded-full border-2 border-[#B2612A] px-3 py-1 text-xs font-medium text-[#B2612A] transition-colors hover:bg-[#B2612A]/10 active:bg-[#B2612A]/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          我要記帳
        </button>
        <button
          type="button"
          onClick={() => onQuickAction("推薦飲料給我")}
          disabled={sending}
          className="flex-shrink-0 cursor-pointer rounded-full border-2 border-[#B2612A] px-3 py-1 text-xs font-medium text-[#B2612A] transition-colors hover:bg-[#B2612A]/10 active:bg-[#B2612A]/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          推薦飲料給我
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-full bg-[#F6F2EA] px-2 py-1.5 ring-1 ring-black/5 focus-within:ring-2 focus-within:ring-[#C9732F]/40">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImageSelect(file);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="上傳照片"
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#8A7A63] transition-colors hover:bg-black/5 hover:text-[#4A3424]"
        >
          <Camera className="size-4" />
        </button>
        <input
          ref={ref}
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) onSend();
          }}
          placeholder={pendingImagePreview ? "想補充什麼嗎?(選填)" : "記一筆,或找飲料喝,跟我說..."}
          className="flex-1 bg-transparent px-2 py-1 text-base outline-none"
        />
        <button
          onClick={onSend}
          disabled={!canSend}
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#D98A44] to-[#B2612A] text-white transition hover:brightness-110 active:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send className="size-4" />
        </button>
      </div>
    </div>
  );
});

export default ChatInputBar;
