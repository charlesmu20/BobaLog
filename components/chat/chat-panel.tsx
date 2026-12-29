"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle } from "lucide-react";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { useChatMessages } from "@/lib/hooks/useChatMessages";
import { toDisplayableImage } from "@/lib/image-utils";
import ChatMessageItem, { Avatar, bubbleMotion } from "@/components/chat/chat-message-item";
import LoginRequiredModal from "@/components/login-required-modal";
import ChatHeader from "@/components/chat/chat-header";
import ChatInputBar from "@/components/chat/chat-input-bar";
import ChatToggleButton from "@/components/chat/chat-toggle-button";
import TypingIndicator from "@/components/chat/typing-indicator";

export default function ChatPanel() {
  const pathname = usePathname();
  const { user } = useCurrentUser();
  const {
    messages,
    sendMessage,
    sending,
    error,
    canRetry,
    retryLastMessage,
    confirmDraft,
    confirmingIds,
    confirmErrors,
    cancelDraft,
    reportWrongDraft,
    resetChat,
  } = useChatMessages(user?.uid ?? null);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [pendingImagePreview, setPendingImagePreview] = useState<string | null>(null);
  const imageSelectionRef = useRef(0);

  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending, open]);

  const textInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) textInputRef.current?.focus();
  }, [open]);

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setShowLoginModal(false);
  }

  if (pathname === "/login") return null;

  async function handleImageSelect(file: File) {
    const selectionId = ++imageSelectionRef.current;
    const displayable = await toDisplayableImage(file);
    if (imageSelectionRef.current !== selectionId) return;

    setPendingImage(displayable);
    setPendingImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(displayable);
    });
  }

  function handleImageClear() {
    if (pendingImagePreview) URL.revokeObjectURL(pendingImagePreview);
    setPendingImage(null);
    setPendingImagePreview(null);
  }

  function handleSend() {
    const text = input;
    const image = pendingImage;
    setInput("");
    if (pendingImagePreview) URL.revokeObjectURL(pendingImagePreview);
    setPendingImage(null);
    setPendingImagePreview(null);
    sendMessage(text, image);
  }

  function handleReset() {
    if (pendingImagePreview) URL.revokeObjectURL(pendingImagePreview);
    setPendingImage(null);
    setPendingImagePreview(null);
    setInput("");
    resetChat();
  }

  function handleToggle() {
    if (!user) {
      setShowLoginModal(true);
      return;
    }
    setOpen((prev) => !prev);
  }

  return (
    <>
      <LoginRequiredModal open={showLoginModal} onClose={() => setShowLoginModal(false)} />

      <AnimatePresence>
        {user && open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-4 z-40 flex flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-[#F7EAD7] to-[#FBF8F3] shadow-2xl ring-[3px] ring-[#3C332B] min-[760px]:inset-auto min-[760px]:bottom-24 min-[760px]:right-6 min-[760px]:h-[560px] min-[760px]:w-[420px]"
          >
            <ChatHeader onClose={() => setOpen(false)} onReset={handleReset} />

            <div className="flex-1 space-y-2.5 overflow-y-auto px-3 pb-4 pt-6">
              {messages.length === 0 && !sending && (
                <motion.div {...bubbleMotion(false)} className="flex items-end gap-2">
                  <Avatar />
                  <div className="max-w-[80%] rounded-2xl rounded-bl-md bg-white px-4 py-2.5 text-sm text-[#3C332B] shadow-sm ring-1 ring-black/5">
                    嗨!想記一筆剛喝的,或是想找飲料喝,都可以跟我說~
                  </div>
                </motion.div>
              )}
              {messages.map((m) => (
                <ChatMessageItem
                  key={m.id}
                  message={m}
                  userPhotoURL={user?.photoURL}
                  onConfirm={confirmDraft}
                  isConfirming={confirmingIds.has(m.id)}
                  confirmError={confirmErrors[m.id]}
                  onCancel={cancelDraft}
                  onWrong={reportWrongDraft}
                  onQuickReply={(text) => sendMessage(text)}
                  quickReplyDisabled={sending}
                  showTimestamp
                  onNavigate={() => setOpen(false)}
                />
              ))}
              <AnimatePresence>{sending && <TypingIndicator />}</AnimatePresence>
              {error && (
                <motion.div {...bubbleMotion(false)} className="flex items-end justify-start gap-2">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-red-100">
                    <AlertCircle className="size-3.5 text-red-500" />
                  </div>
                  <div className="flex max-w-[80%] items-center gap-2.5 rounded-2xl rounded-bl-md bg-red-50 px-4 py-2.5 text-sm text-red-700 shadow-sm ring-1 ring-red-200">
                    <span>{error}</span>
                    {canRetry && (
                      <button
                        onClick={retryLastMessage}
                        disabled={sending}
                        className="shrink-0 cursor-pointer rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-200 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        重試
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
              <div ref={bottomRef} />
            </div>

            <ChatInputBar
              ref={textInputRef}
              input={input}
              onInputChange={setInput}
              onSend={handleSend}
              sending={sending}
              pendingImagePreview={pendingImagePreview}
              onImageSelect={handleImageSelect}
              onImageClear={handleImageClear}
              onQuickAction={(text) => sendMessage(text)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {!open && <ChatToggleButton onClick={handleToggle} />}
    </>
  );
}
