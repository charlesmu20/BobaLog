"use client";

import { useState, useMemo } from "react";
import { deleteDoc, doc } from "firebase/firestore";
import { Plus, ChevronDown } from "lucide-react";
import { db } from "@/lib/firebase";
import LogModal from "@/components/log/log-modal";
import StatCards from "@/components/log/stat-cards";
import MonthFilter from "@/components/log/month-filter";
import FavoriteBrands from "@/components/log/favorite-brands";
import FavoriteDrinks from "@/components/log/favorite-drinks";
import DailyReceiptList from "@/components/log/daily-receipt-list";
import { getCurrentMonthKey, monthKeyOf, calcStreak, formatMonthLabel } from "@/lib/history-utils";
import type { LogEntry } from "@/lib/types";
import type { Brand } from "@/lib/brands";
import ConfirmDialog from "@/components/log/confirm-dialog";

export default function HistoryView({
  uid,
  brands,
  logs,
  onAddClick,
  onSuccess,
}: {
  uid: string;
  brands: Brand[];
  logs: LogEntry[];
  onAddClick: () => void;
  onSuccess?: (message: string) => void;
}) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [editingLog, setEditingLog] = useState<LogEntry | null>(null);
	const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
	const [fadingOutId, setFadingOutId] = useState<string | null>(null);
	const [statsOpen, setStatsOpen] = useState(false);
	const monthOptions = useMemo(() => {
	const set = new Set<string>();
	for (const log of logs) {
			set.add(monthKeyOf(log.date));
	}
	set.add(getCurrentMonthKey());
	return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
	}, [logs]);
	const logsInSelectedMonth = useMemo(() => {
	return logs.filter((log) => monthKeyOf(log.date) === selectedMonth);
	}, [logs, selectedMonth]);
  const monthlyTotal = useMemo(
    () => logsInSelectedMonth.reduce((sum, log) => sum + log.amount, 0),
    [logsInSelectedMonth]
  );

  const monthlyCount = logsInSelectedMonth.length;

  const avgPerCup = monthlyCount > 0 ? Math.round(monthlyTotal / monthlyCount) : 0;

  const streakDays = useMemo(() => calcStreak(logs), [logs]);

	const { previousMonthTotal, previousMonthCount } = useMemo(() => {
  const [year, month] = selectedMonth.split("-").map(Number);
  const prevKey = `${new Date(year, month - 2, 1).getFullYear()}-${String(
    new Date(year, month - 2, 1).getMonth() + 1
  ).padStart(2, "0")}`;
  const prevLogs = logs.filter((log) => monthKeyOf(log.date) === prevKey);
  return {
    previousMonthTotal: prevLogs.reduce((sum, log) => sum + log.amount, 0),
    previousMonthCount: prevLogs.length,
  };
}, [logs, selectedMonth]);
  const favoriteBrands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const log of logsInSelectedMonth) {
      counts.set(log.brand, (counts.get(log.brand) || 0) + 1);
    }
    const list = Array.from(counts.entries()).map(([brand, count]) => ({
      brand,
      count,
    }));
    list.sort((a, b) => b.count - a.count);
    return list.slice(0, 3);
  }, [logsInSelectedMonth]);
  const favoriteDrinks = useMemo(() => {
    const counts = new Map<string, { brand: string; drink: string; count: number }>();
    for (const log of logsInSelectedMonth) {
      const key = `${log.brand}::${log.drink}`;
      const entry = counts.get(key);
      if (entry) entry.count += 1;
      else counts.set(key, { brand: log.brand, drink: log.drink, count: 1 });
    }
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
  }, [logsInSelectedMonth]);
	const groupedByDate = useMemo(() => {
	const groups = new Map<string, LogEntry[]>();
	for (const log of logsInSelectedMonth) {
			if (!groups.has(log.date)) groups.set(log.date, []);
			groups.get(log.date)!.push(log);
	}
	return Array.from(groups.entries())
			.map(([key, items]) => ({
			key,
			date: key,
			items,
			subtotal: items.reduce((sum, log) => sum + log.amount, 0),
			}))
			.sort((a, b) => (a.date < b.date ? 1 : -1));
	}, [logsInSelectedMonth]);
  const handleConfirmDelete = () => {
  if (!deleteTargetId) return;
  const id = deleteTargetId;
  setDeleteTargetId(null);
  setFadingOutId(id);
  setTimeout(() => {
    deleteDoc(doc(db, "logs", id)).finally(() => setFadingOutId(null));
  }, 220);
	};

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <MonthFilter value={selectedMonth} onChange={setSelectedMonth} options={monthOptions} />
        <button
          type="button"
          onClick={onAddClick}
          className="flex items-center gap-1 rounded-full border-[3px] border-[#3C332B] bg-[#3C332B] px-4 py-2 text-sm font-bold text-[#F6F2EA] shadow-[3px_3px_0_0_#3C332B] transition-all cursor-pointer hover:bg-[#A6C285] hover:text-[#3C332B] hover:shadow-[2px_2px_0_0_#3C332B] hover:translate-x-px hover:translate-y-px"
        >
          <Plus className="h-4 w-4" />
          新增紀錄
        </button>
      </div>
		<div className="mb-4 overflow-hidden rounded-2xl border-[3px] border-[#3C332B] shadow-[3px_3px_0_0_#3C332B]">
			<div className="flex items-center justify-between gap-2 bg-[#3C332B] px-4 py-2.5 text-[#F6F2EA]">
				<span className="text-sm font-bold tracking-wide">本月摘要</span>
				<div className="flex items-center gap-3">
					<span className="text-xs font-bold tracking-widest text-[#A6C285]">{formatMonthLabel(selectedMonth)}</span>
					<button
						type="button"
						onClick={() => setStatsOpen((v) => !v)}
						aria-expanded={statsOpen}
						aria-label="展開或收合本月摘要"
						className="flex cursor-pointer items-center text-[#F6F2EA] min-[1076px]:hidden"
					>
						<ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-300 ${statsOpen ? "rotate-180" : ""}`} />
					</button>
				</div>
			</div>
			<div
				className={`overflow-hidden bg-[#E3D8C6] bg-[radial-gradient(#3C332B26_1.5px,transparent_1.5px)] bg-[length:14px_14px] transition-[max-height] duration-300 ease-in-out min-[1076px]:max-h-none ${
					statsOpen ? "max-h-[1000px]" : "max-h-0"
				}`}
			>
				<div className="grid grid-cols-1 gap-3 p-3 min-[1076px]:grid-cols-[minmax(320px,440px)_1fr]">
					<StatCards
						total={monthlyTotal}
						count={monthlyCount}
						totalDiff={monthlyTotal - previousMonthTotal}
						countDiff={monthlyCount - previousMonthCount}
						avgPerCup={avgPerCup}
						streakDays={streakDays}
					/>
					<div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3">
						<FavoriteBrands list={favoriteBrands} brands={brands} />
						<FavoriteDrinks list={favoriteDrinks} brands={brands} />
					</div>
				</div>
			</div>
		</div>
      <DailyReceiptList
        groups={groupedByDate}
        onEdit={setEditingLog}
        onDelete={setDeleteTargetId}
		brands={brands}
		fadingOutId={fadingOutId}
      />
      <LogModal
        key={editingLog?.id ?? "new"}
        open={!!editingLog}
        onClose={() => setEditingLog(null)}
        uid={uid}
        editingLog={editingLog}
		brands={brands}
		logs={logs}
		onSuccess={onSuccess}
      />
			{deleteTargetId && (
				<ConfirmDialog
					message="確定要刪除這筆紀錄嗎?"
					onCancel={() => setDeleteTargetId(null)}
					onConfirm={handleConfirmDelete}
				/>
			)}
    </div>
  );
}