"use client";
import { useEffect, useState } from "react";

export function useImagesReady(urls: (string | null | undefined)[], maxWaitMs = 2500) {
  const key = [...new Set(urls.filter((u): u is string => !!u))].sort().join("\n");
  const [readyKey, setReadyKey] = useState("");

  useEffect(() => {
    if (key === "") return;

    const list = key.split("\n");
    let cancelled = false;
    let settledCount = 0;

    const markOneSettled = () => {
      settledCount += 1;
      if (!cancelled && settledCount >= list.length) setReadyKey(key);
    };

    list.forEach((url) => {
      const img = new window.Image();
      img.onload = markOneSettled;
      img.onerror = markOneSettled;
      img.src = url;
    });

    const timer = setTimeout(() => {
      if (!cancelled) setReadyKey(key);
    }, maxWaitMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, maxWaitMs]);

  return key === "" || readyKey === key;
}
