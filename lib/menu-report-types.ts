import type { Timestamp } from "firebase/firestore";

export type MenuReportIssueType = "menuItem" | "price" | "update";
export const ISSUE_TYPE_LABELS: Record<MenuReportIssueType, string> = {
  menuItem: "菜單品項問題",
  price: "菜單價格問題",
  update: "菜單更新",
};

export type MenuReportStatus = "pending" | "approved" | "rejected" | "applied";
export const STATUS_LABELS: Record<MenuReportStatus, string> = {
  pending: "待審核",
  approved: "已核准",
  rejected: "已拒絕",
  applied: "已套用",
};

export type DiffType = "newItem" | "priceMismatch" | "possiblyRemoved";

export type DrinkDiffItem = {
  diffId: string;
  type: DiffType;
  name: string;
  currentPrices?: { M: number; L: number };
  extractedPrices?: { M: number; L: number };
  drinkId?: string;
  category?: string | null;
  note?: string | null;
};

export type AddOnDiffItem = {
  diffId: string;
  type: DiffType;
  name: string;
  currentPrice?: number;
  extractedPrice?: number;
};

export type AppliedChange = {
  diffId: string;
  kind: "drink" | "addOn";
  type: DiffType;
  name: string;
  drinkId?: string;
  previousState: unknown;
  reverted: boolean;
};

export type MenuReport = {
  id: string;
  uid: string;
  brandSlug: string;
  brandName: string;
  issueType: MenuReportIssueType;
  description: string;
  photoUrl: string | null;
  status: MenuReportStatus;
  note?: string | null;
  createdAt: Timestamp | null;
  aiDiffStatus?: "done" | "error";
  aiDiff?: {
    drinks: DrinkDiffItem[];
    addOns: AddOnDiffItem[];
    drinksCompared: boolean;
    addOnsCompared: boolean;
    uncertainNote?: string;
  };
  aiDiffError?: string;
  appliedChanges?: AppliedChange[];
  appliedAt?: Timestamp | null;
};

export function reportStatusLabel(report: Pick<MenuReport, "status" | "appliedChanges">): string {
  if (report.status === "applied") {
    const allReverted =
      !!report.appliedChanges?.length && report.appliedChanges.every((c) => c.reverted);
    return allReverted ? `${STATUS_LABELS.applied}(已復原)` : STATUS_LABELS.applied;
  }
  return STATUS_LABELS[report.status];
}
