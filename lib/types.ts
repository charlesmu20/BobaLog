import { Timestamp } from "firebase/firestore";
import type { AddOn } from "@/lib/brands";

export type LogEntry = {
  id: string;
  brand: string;
  drink: string;
  size: "M" | "L" | null;
  amount: number;
  date: string;
  note: string;
  addOns?: AddOn[];
  createdAt: Timestamp;
  brandSlug?: string;
  drinkId?: string;
};