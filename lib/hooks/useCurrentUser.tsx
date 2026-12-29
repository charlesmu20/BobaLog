"use client";
import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { syncUserProfile } from "@/lib/user-profile";

type CurrentUserValue = { user: User | null; checkingAuth: boolean; refreshUser: () => Promise<void> };

const CurrentUserContext = createContext<CurrentUserValue | null>(null);

export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setCheckingAuth(false);
      if (currentUser) void syncUserProfile(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const refreshUser = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const current = auth.currentUser;
    if (current) {
      setUser(Object.assign(Object.create(Object.getPrototypeOf(current)), current));
      void syncUserProfile(current);
    }
  };

  return (
    <CurrentUserContext.Provider value={{ user, checkingAuth, refreshUser }}>
      {children}
    </CurrentUserContext.Provider>
  );
}

export function useCurrentUser() {
  const value = useContext(CurrentUserContext);
  if (!value) {
    throw new Error("useCurrentUser必須在CurrentUserProvider底下使用");
  }
  return value;
}
