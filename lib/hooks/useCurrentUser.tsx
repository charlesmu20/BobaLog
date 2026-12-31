"use client";
import { createContext, useContext, useState, useEffect, useMemo, useCallback, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { syncUserProfile } from "@/lib/user-profile";

type CurrentUserValue = { user: User | null; checkingAuth: boolean; refreshUser: () => Promise<void> };

const CurrentUserContext = createContext<CurrentUserValue | null>(null);

export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  // Bumped after refreshUser() so consumers re-render even though `reload()`
  // mutates the same User object in place (no new reference for React to notice).
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setCheckingAuth(false);
      if (currentUser) void syncUserProfile(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const current = auth.currentUser;
    if (current) {
      setUser(current);
      setVersion((v) => v + 1);
      void syncUserProfile(current);
    }
  }, []);

  const value = useMemo(
    () => ({ user, checkingAuth, refreshUser }),
    [user, checkingAuth, refreshUser, version]
  );

  return <CurrentUserContext.Provider value={value}>{children}</CurrentUserContext.Provider>;
}

export function useCurrentUser() {
  const value = useContext(CurrentUserContext);
  if (!value) {
    throw new Error("useCurrentUser必須在CurrentUserProvider底下使用");
  }
  return value;
}
