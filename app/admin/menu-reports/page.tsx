"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { useIsAdmin } from "@/lib/hooks/useIsAdmin";
import { useMenuReports } from "@/lib/hooks/useMenuReports";
import { STICKER_CARD_BASE } from "@/lib/sticker-card";
import { loadingGuard, errorGuard } from "@/components/async-guard";
import MenuReportSidebar from "@/components/admin/menu-report-sidebar";
import MenuReportDetail from "@/components/admin/menu-report-detail";
import LoginRequiredModal from "@/components/login-required-modal";

const MAIN_CLASS = "mx-auto w-full max-w-6xl min-w-0 px-2.5 py-6 min-[760px]:px-6";

export default function MenuReportAdminPage() {
  const { user, checkingAuth } = useCurrentUser();
  const { isAdmin, checkingAdmin } = useIsAdmin();
  const router = useRouter();
  const { reports, loading, error, retry } = useMenuReports(isAdmin);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!checkingAuth && !checkingAdmin && user && !isAdmin) {
      router.push("/");
    }
  }, [checkingAuth, checkingAdmin, user, isAdmin, router]);

  const didAutoSelect = useRef(false);
  useEffect(() => {
    if (selectedId || didAutoSelect.current) return;
    const firstPending = reports.find((r) => r.status === "pending");
    if (firstPending) {
      didAutoSelect.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedId(firstPending.id);
    }
  }, [reports, selectedId]);

  if (checkingAuth || checkingAdmin) return loadingGuard(MAIN_CLASS, "確認權限中...");

  if (!user) {
    return (
      <main className={MAIN_CLASS}>
        <LoginRequiredModal open onClose={() => router.replace("/")} />
      </main>
    );
  }

  if (!isAdmin) return null;

  if (loading) return loadingGuard(MAIN_CLASS, "載入回報中...");

  if (error) return errorGuard(MAIN_CLASS, "回報資料載入失敗", undefined, retry);

  const selectedReport = reports.find((r) => r.id === selectedId) ?? null;

  return (
    <main className={MAIN_CLASS}>
      <h2 className="mb-4 text-lg font-bold text-[#3C332B]">菜單回報管理</h2>
      <div
        className={`${STICKER_CARD_BASE} flex flex-col overflow-hidden shadow-[4px_4px_0_0_#3C332B] min-[760px]:h-[calc(100vh-200px)] min-[760px]:min-h-[500px] min-[760px]:flex-row`}
      >
        <MenuReportSidebar
          reports={reports}
          selectedId={selectedId}
          onSelect={setSelectedId}
          hideOnMobile={!!selectedReport}
        />
        {selectedReport ? (
          <MenuReportDetail
            key={selectedReport.id}
            report={selectedReport}
            onBack={() => setSelectedId(null)}
          />
        ) : (
          <div className="hidden min-h-[160px] flex-1 items-center justify-center text-sm text-[#8A7A63] min-[760px]:flex">
            選一筆回報查看詳細內容
          </div>
        )}
      </div>
    </main>
  );
}
