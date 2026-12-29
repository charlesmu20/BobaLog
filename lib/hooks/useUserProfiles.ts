"use client";
import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

export type LiveUserProfile = { displayName?: string; photoURL?: string | null };

export function useUserProfiles(uids: string[]) {
  const [profiles, setProfiles] = useState<Record<string, LiveUserProfile>>({});

  const key = [...new Set(uids)].sort().join(",");

  useEffect(() => {
    const distinctUids = key ? key.split(",") : [];
    if (distinctUids.length === 0) return;

    const unsubscribes = distinctUids.map((uid) =>
      onSnapshot(doc(db, "users", uid), (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const next: LiveUserProfile = { displayName: data.displayName, photoURL: data.photoURL };
        setProfiles((prev) => {
          const current = prev[uid];
          if (current && current.displayName === next.displayName && current.photoURL === next.photoURL) {
            return prev;
          }
          return { ...prev, [uid]: next };
        });
      })
    );

    return () => unsubscribes.forEach((unsub) => unsub());
  }, [key]);

  return profiles;
}
