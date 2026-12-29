"use client";
import { useState } from "react";

export function useDropdown() {
  const [open, setOpen] = useState(false);

  const handleBlur = () => {
    setTimeout(() => setOpen(false), 150);
  };

  return { open, setOpen, handleBlur };
}
