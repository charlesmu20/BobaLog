"use client";
import { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { doc, updateDoc } from "firebase/firestore";
import { db, functions } from "@/lib/firebase";

const applyMenuReportDecisionFn = httpsCallable<
  { reportId: string; approvedDiffIds: string[] },
  { appliedCount: number }
>(functions, "applyMenuReportDecision");

const revertAllMenuReportChangesFn = httpsCallable<
  { reportId: string },
  { revertedCount: number }
>(functions, "revertAllMenuReportChanges");

function extractMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && /[一-鿿]/.test(err.message)) {
    return err.message;
  }
  return fallback;
}

export function useMenuReportActions() {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  const run = async <T,>(action: () => Promise<T>, fallbackMessage: string): Promise<T> => {
    setWorking(true);
    setError("");
    try {
      return await action();
    } catch (err) {
      setError(extractMessage(err, fallbackMessage));
      throw err;
    } finally {
      setWorking(false);
    }
  };

  const applyDecision = (reportId: string, approvedDiffIds: string[]) =>
    run(() => applyMenuReportDecisionFn({ reportId, approvedDiffIds }), "套用失敗,請稍後再試");

  const revertAllChanges = (reportId: string) =>
    run(() => revertAllMenuReportChangesFn({ reportId }), "復原失敗,請稍後再試");

  const updateStatus = (reportId: string, status: "approved" | "rejected", note: string) =>
    run(
      () => updateDoc(doc(db, "menuReports", reportId), { status, note: note.trim() || null }),
      "更新失敗,請稍後再試"
    );

  return { working, error, applyDecision, revertAllChanges, updateStatus };
}
