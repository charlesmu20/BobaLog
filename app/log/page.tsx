"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import LogModal from "@/components/log/log-modal";
import HistoryView from "@/components/log/history-view";
import LoginRequiredModal from "@/components/login-required-modal";
import { loadingGuard, errorGuard } from "@/components/async-guard";
import SuccessToast from "@/components/ui/success-toast";
import { useBrands } from "@/lib/hooks/useBrands";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { useSuccessToast } from "@/lib/hooks/useSuccessToast";
import { useLogs } from "@/lib/hooks/useLogs";

// 跟首頁、品牌頁同一套:手機版px-2.5讓內容多一點寬度可以用,760px以上才切回px-6
const MAIN_CLASS = "w-full min-w-0 max-w-6xl mx-auto px-2.5 py-5 min-[760px]:px-6";

export default function LogPage() {
  const { user, checkingAuth } = useCurrentUser();
  const [logOpen, setLogOpen] = useState(false);
  const router = useRouter();
  const { brands, brandsLoading, brandsError, retry } = useBrands();
  // 新增/編輯紀錄成功後的小型提示,跟勳章解鎖toast同一套視覺語言,
  // 但擺在左下角避免跟badge-unlock-toast(右下角)疊在一起
  const { toast: successToast, showToast: setSuccessToast } = useSuccessToast();
  // logs原本只活在HistoryView裡面,搬到這一層,這樣新增紀錄用的LogModal
  // (下面那個,不是HistoryView裡編輯用的那個)也拿得到,才能做快速進帳
  const { logs, logsError, retryLogs } = useLogs(user?.uid ?? null);

  // 還在檢查登入狀態就先loading,不要在這段期間閃一下彈窗
  if (checkingAuth) return loadingGuard(MAIN_CLASS);

  // 確定沒登入:跟收藏/留言/評分同一套體驗,彈出說明彈窗而不是無聲導去/login,
  // 使用者自己選要前往登入還是關掉回首頁(這頁對未登入的人沒內容可看,所以關掉時導回首頁)
  if (!user) {
    return (
      <main className={MAIN_CLASS}>
        <LoginRequiredModal open onClose={() => router.replace("/")} />
      </main>
    );
  }

  // 品牌清單還沒抓完也算loading;條件式留在這裡的if裡(不要包進loadingGuard的參數),
  // 下面user.uid才能順利narrow成非null
  if (brandsLoading) return loadingGuard(MAIN_CLASS);

  // 抓取品牌清單失敗(離線、網路問題等):給可重試的錯誤卡片,
  // 不然畫面會卡在上面的LoadingCard轉圈圈出不來
  if (brandsError) return errorGuard(MAIN_CLASS, "品牌資料載入失敗", undefined, retry);

  // logs監聽失敗:同樣給可重試的錯誤卡片,不要悄悄顯示成「完全沒記過帳」的空清單
  if (logsError) return errorGuard(MAIN_CLASS, "日誌資料載入失敗", undefined, retryLogs);

  return (
    <main className={MAIN_CLASS}>
      <HistoryView
        uid={user.uid}
        brands={brands}
        logs={logs}
        onAddClick={() => setLogOpen(true)}
        onSuccess={setSuccessToast}
      />

      <LogModal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        uid={user.uid}
        brands={brands}
        logs={logs}
        onSuccess={setSuccessToast}
      />

      <SuccessToast message={successToast} />
    </main>
  );
}