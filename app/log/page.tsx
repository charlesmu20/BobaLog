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

const MAIN_CLASS = "w-full min-w-0 max-w-6xl mx-auto px-2.5 py-5 min-[760px]:px-6";

export default function LogPage() {
  const { user, checkingAuth } = useCurrentUser();
  const [logOpen, setLogOpen] = useState(false);
  const router = useRouter();
  const { brands, brandsLoading, brandsError, retry } = useBrands();
  const { toast: successToast, showToast: setSuccessToast } = useSuccessToast();
  const { logs, logsError, retryLogs } = useLogs(user?.uid ?? null);

  if (checkingAuth) return loadingGuard(MAIN_CLASS);

  if (!user) {
    return (
      <main className={MAIN_CLASS}>
        <LoginRequiredModal open onClose={() => router.replace("/")} />
      </main>
    );
  }

  if (brandsLoading) return loadingGuard(MAIN_CLASS);

  if (brandsError) return errorGuard(MAIN_CLASS, "品牌資料載入失敗", undefined, retry);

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