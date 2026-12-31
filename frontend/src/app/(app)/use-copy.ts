"use client";

import { useRef, useState } from "react";

/** Copies a text, or selects the element with the ref if the browser doesn't allow that. */
export function useCopy<E extends HTMLElement>(text: string) {
  const ref = useRef<E>(null);
  const [result, setResult] = useState<"copied" | "copyYourself">();

  async function copy() {
    try {
      // Browsers offer no clipboard to pages opened over plain HTTP. That throws here too.
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      if (ref.current) {
        window.getSelection()?.selectAllChildren(ref.current);
      }
      setResult("copyYourself");
    }
  }

  return { ref, copy, result };
}
