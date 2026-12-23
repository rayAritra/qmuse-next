"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** useState persisted to localStorage (hydrates after mount to avoid SSR mismatch). */
export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const ready = useRef(false);
  useEffect(() => {
    // hydrate after mount (localStorage is unavailable during SSR)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { const raw = localStorage.getItem(key); if (raw) setValue(JSON.parse(raw)); } catch {}
    ready.current = true;
  }, [key]);
  useEffect(() => { if (ready.current) try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }, [key, value]);
  return [value, setValue, ready] as const;
}

export function useToast() {
  const [msg, setMsg] = useState<{ text: string; kind: "ok" | "err" } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((text: string, kind: "ok" | "err" = "ok") => {
    setMsg({ text, kind }); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(null), 4500);
  }, []);
  return [msg, show] as const;
}
