"use client";
import { createContext, useCallback, useContext, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCurrentUser } from "./useCurrentUser";

type UserBadgesValue = {
  unlockedBadges: Map<string, Date>;
  badgesLoading: boolean;
  badgesError: boolean;
  retryBadges: () => void;
};

type Snapshot = { unlockedBadges: Map<string, Date>; badgesLoading: boolean; badgesError: boolean };
const EMPTY_SNAPSHOT: Snapshot = { unlockedBadges: new Map(), badgesLoading: true, badgesError: false };

const UserBadgesContext = createContext<UserBadgesValue | null>(null);

export function UserBadgesProvider({ children }: { children: ReactNode }) {
  const { user } = useCurrentUser();
  const uid = user?.uid ?? null;

  const [retryToken, setRetryToken] = useState(0);
  const stateRef = useRef<Snapshot>(EMPTY_SNAPSHOT);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!uid) {
        stateRef.current = { unlockedBadges: new Map(), badgesLoading: false, badgesError: false };
        onStoreChange();
        return () => {};
      }

      stateRef.current = { unlockedBadges: stateRef.current.unlockedBadges, badgesLoading: true, badgesError: false };
      onStoreChange();

      const q = query(collection(db, "userBadges"), where("uid", "==", uid));

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const entries = snapshot.docs.map((doc) => {
            const data = doc.data();
            return [data.badgeId, data.unlockedAt.toDate()] as [string, Date];
          });
          stateRef.current = { unlockedBadges: new Map(entries), badgesLoading: false, badgesError: false };
          onStoreChange();
        },
        (error) => {
          console.error("userBadges監聽失敗", error);
          stateRef.current = { unlockedBadges: stateRef.current.unlockedBadges, badgesLoading: false, badgesError: true };
          onStoreChange();
        }
      );

      return () => unsubscribe();
    },
    [uid, retryToken]
  );

  const getSnapshot = useCallback(() => stateRef.current, []);

  const { unlockedBadges, badgesLoading, badgesError } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return (
    <UserBadgesContext.Provider
      value={{
        unlockedBadges,
        badgesLoading,
        badgesError,
        retryBadges: () => setRetryToken((t) => t + 1),
      }}
    >
      {children}
    </UserBadgesContext.Provider>
  );
}

export function useUserBadges() {
  const value = useContext(UserBadgesContext);
  if (!value) {
    throw new Error("useUserBadges必須在UserBadgesProvider底下使用");
  }
  return value;
}
