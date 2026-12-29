"use client";
import { useState, useEffect } from "react";
import { useCurrentUser } from "./useCurrentUser";

export function useIsAdmin() {
  const { user, checkingAuth } = useCurrentUser();
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(true);

  useEffect(() => {
    if (checkingAuth) return;
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsAdmin(false);
      setCheckingAdmin(false);
      return;
    }
    let cancelled = false;
    user.getIdTokenResult().then((result) => {
      if (cancelled) return;
      setIsAdmin(result.claims.admin === true);
      setCheckingAdmin(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user, checkingAuth]);

  return { isAdmin, checkingAdmin: checkingAuth || checkingAdmin };
}
