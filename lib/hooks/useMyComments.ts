"use client";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { collection, query, where, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Comment } from "@/lib/hooks/useComments";

export type MyComment = Comment & { brandSlug: string; drinkId: string };

type Snapshot = { comments: MyComment[]; commentsLoading: boolean; commentsError: boolean };
const EMPTY_SNAPSHOT: Snapshot = { comments: [], commentsLoading: true, commentsError: false };

export function useMyComments(uid: string | null) {
  const [retryToken, setRetryToken] = useState(0);
  const stateRef = useRef<Snapshot>(EMPTY_SNAPSHOT);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!uid) {
        stateRef.current = { comments: [], commentsLoading: false, commentsError: false };
        onStoreChange();
        return () => {};
      }

      stateRef.current = { comments: stateRef.current.comments, commentsLoading: true, commentsError: false };
      onStoreChange();

      const q = query(collection(db, "comments"), where("uid", "==", uid), orderBy("createdAt", "desc"));

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MyComment, "id">),
          }));
          stateRef.current = { comments: list, commentsLoading: false, commentsError: false };
          onStoreChange();
        },
        (error) => {
          console.error("myComments監聽失敗", error);
          stateRef.current = { comments: stateRef.current.comments, commentsLoading: false, commentsError: true };
          onStoreChange();
        }
      );

      return () => unsubscribe();
    },
    [uid, retryToken]
  );

  const getSnapshot = useCallback(() => stateRef.current, []);

  const { comments, commentsLoading, commentsError } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return { comments, commentsLoading, commentsError, retryComments: () => setRetryToken((t) => t + 1) };
}
