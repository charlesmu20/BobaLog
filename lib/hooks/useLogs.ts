"use client";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { collection, query, where, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { LogEntry } from "@/lib/types";

type Snapshot = { logs: LogEntry[]; logsError: boolean };
const EMPTY_SNAPSHOT: Snapshot = { logs: [], logsError: false };

export function useLogs(uid: string | null) {
  const [retryToken, setRetryToken] = useState(0);
  const stateRef = useRef<Snapshot>(EMPTY_SNAPSHOT);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!uid) return () => {};

      stateRef.current = { logs: stateRef.current.logs, logsError: false };
      onStoreChange();

      const q = query(collection(db, "logs"), where("uid", "==", uid), orderBy("date", "desc"));
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const data = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          })) as LogEntry[];
          stateRef.current = { logs: data, logsError: false };
          onStoreChange();
        },
        (error) => {
          console.error("logs監聽失敗", error);
          stateRef.current = { logs: stateRef.current.logs, logsError: true };
          onStoreChange();
        }
      );
      return () => unsubscribe();
    },
    [uid, retryToken]
  );

  const getSnapshot = useCallback(() => stateRef.current, []);

  const { logs, logsError } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return { logs, logsError, retryLogs: () => setRetryToken((t) => t + 1) };
}
