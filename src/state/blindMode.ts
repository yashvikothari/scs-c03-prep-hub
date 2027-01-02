import { useEffect, useState } from "react";

// A display preference like the theme, so it lives outside the progress record:
// importing or resetting progress leaves it alone, and the progress schema is unchanged.
const KEY = "scs-c03-blind-mode";

function load(): boolean {
  try {
    return localStorage.getItem(KEY) === "true";
  } catch {
    return false;
  }
}

export function useBlindMode(): { blindMode: boolean; toggleBlindMode: () => void } {
  const [blindMode, setBlindMode] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, String(blindMode));
    } catch {
      // The toggle still works for this visit if browser storage is unavailable or full.
    }
  }, [blindMode]);

  return { blindMode, toggleBlindMode: () => setBlindMode((current) => !current) };
}

/** Neutral stand-in for a title, numbered by position in the full list so filters never renumber it. */
export function blindLabel(kind: "Policy Lab" | "Log Drill", index: number): string {
  return `${kind} ${String(index + 1).padStart(2, "0")}`;
}
