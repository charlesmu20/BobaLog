"use client";
import { useEffect, useState } from "react";

const TYPE_SPEED_MS = 18;

export default function TypewriterText({ text }: { text: string }) {
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    if (!text) return;
    const id = setInterval(() => {
      setVisibleCount((prev) => {
        if (prev >= text.length) {
          clearInterval(id);
          return prev;
        }
        return prev + 1;
      });
    }, TYPE_SPEED_MS);
    return () => clearInterval(id);
  }, [text]);

  return <>{text.slice(0, visibleCount)}</>;
}
