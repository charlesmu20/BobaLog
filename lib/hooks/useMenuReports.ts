"use client";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { MenuReport } from "@/lib/menu-report-types";

type Snapshot = { reports: MenuReport[]; loading: boolean; error: boolean };
const EMPTY_SNAPSHOT: Snapshot = { reports: [], loading: true, error: false };

export function useMenuReports(enabled: boolean) {
  const [retryToken, setRetryToken] = useState(0);
  const stateRef = useRef<Snapshot>(EMPTY_SNAPSHOT);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!enabled) return () => {};

      stateRef.current = { reports: stateRef.current.reports, loading: true, error: false };
      onStoreChange();

      const q = query(collection(db, "menuReports"), orderBy("createdAt", "desc"));
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          stateRef.current = {
            reports: snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MenuReport, "id">) })),
            loading: false,
            error: false,
          };
          onStoreChange();
        },
        (err) => {
          console.error("menuReports監聽失敗", err);
          stateRef.current = { reports: stateRef.current.reports, loading: false, error: true };
          onStoreChange();
        }
      );
      return () => unsubscribe();
    },
    [enabled, retryToken]
  );

  const getSnapshot = useCallback(() => stateRef.current, []);

  const { reports, loading, error } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return { reports, loading, error, retry: () => setRetryToken((t) => t + 1) };
}
