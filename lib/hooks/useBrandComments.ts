"use client";
import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { collection, query, where, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Comment } from "@/lib/hooks/useComments";
import { useUserProfiles } from "@/lib/hooks/useUserProfiles";

export type BrandComment = Comment & { drinkId: string };

type Snapshot = { comments: BrandComment[]; commentsError: boolean };
const EMPTY_SNAPSHOT: Snapshot = { comments: [], commentsError: false };

export function useBrandComments(brandSlug: string) {
  const stateRef = useRef<Snapshot>(EMPTY_SNAPSHOT);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      stateRef.current = { comments: stateRef.current.comments, commentsError: false };
      onStoreChange();

      const q = query(collection(db, "comments"), where("brandSlug", "==", brandSlug), orderBy("createdAt", "desc"));
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BrandComment, "id">),
          }));
          stateRef.current = { comments: list, commentsError: false };
          onStoreChange();
        },
        (error) => {
          console.error("brandComments監聽失敗", error);
          stateRef.current = { comments: stateRef.current.comments, commentsError: true };
          onStoreChange();
        }
      );

      return unsubscribe;
    },
    [brandSlug]
  );

  const getSnapshot = useCallback(() => stateRef.current, []);

  const { comments, commentsError } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const uidsInComments = useMemo(() => comments.map((c) => c.uid), [comments]);
  const liveProfiles = useUserProfiles(uidsInComments);
  const resolvedComments = useMemo(
    () =>
      comments.map((c) => ({
        ...c,
        displayName: liveProfiles[c.uid]?.displayName ?? c.displayName,
        photoURL: liveProfiles[c.uid]?.photoURL ?? c.photoURL,
      })),
    [comments, liveProfiles]
  );

  return { comments: resolvedComments, commentsError };
}
