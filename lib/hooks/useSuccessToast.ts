"use client";
import { useState, useEffect } from "react";

export function useSuccessToast(duration = 2500) {
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), duration);
    return () => clearTimeout(timer);
  }, [toast, duration]);

  return { toast, showToast: setToast };
}
