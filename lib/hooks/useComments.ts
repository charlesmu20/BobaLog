"use client";
import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { collection, query, where, orderBy, onSnapshot, addDoc, doc, updateDoc, deleteDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useUserProfiles } from "@/lib/hooks/useUserProfiles";

export type Comment = {
  id: string;
  uid: string;
  displayName: string;
  photoURL?: string | null;
  text: string;
  createdAt: number;
};

type Snapshot = { comments: Comment[]; commentsError: boolean };
const EMPTY_SNAPSHOT: Snapshot = { comments: [], commentsError: false };

export function useComments(brandSlug: string, drinkId: string, uid: string | null) {
  const stateRef = useRef<Snapshot>(EMPTY_SNAPSHOT);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      stateRef.current = { comments: stateRef.current.comments, commentsError: false };
      onStoreChange();

      const q = query(
        collection(db, "comments"),
        where("brandSlug", "==", brandSlug),
        where("drinkId", "==", drinkId),
        orderBy("createdAt", "desc")
      );

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Comment, "id">),
          }));
          stateRef.current = { comments: list, commentsError: false };
          onStoreChange();
        },
        (error) => {
          console.error("comments監聽失敗", error);
          stateRef.current = { comments: stateRef.current.comments, commentsError: true };
          onStoreChange();
        }
      );

      return () => unsubscribe();
    },
    [brandSlug, drinkId]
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

  const submitComment = async (displayName: string, photoURL: string | null, text: string) => {
    if (!uid) return;
    await addDoc(collection(db, "comments"), {
      uid,
      displayName,
      photoURL,
      brandSlug,
      drinkId,
      text,
      createdAt: Date.now(),
    });
  };

  return { comments: resolvedComments, commentsError, submitComment };
}

export async function editComment(commentId: string, text: string) {
  await updateDoc(doc(db, "comments", commentId), { text });
}

export async function deleteComment(commentId: string) {
  await deleteDoc(doc(db, "comments", commentId));
}
