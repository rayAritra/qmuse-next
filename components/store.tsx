"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useStored, useToast } from "@/lib/hooks";
import { engineUrl, friendlyError, warmEngine } from "@/lib/engine";
import { emptyStat, engagement, type Stats } from "@/lib/listening";
import { FEATURE_KEYS, type FeatureKey, type QuantumResult, type Song } from "@/lib/types";

export type Mode = "normal" | "expert";
export type Scope = "uploads" | "both";

type Store = ReturnType<typeof useQMuseState>;
const Ctx = createContext<Store | null>(null);
export const useQMuse = () => { const c = useContext(Ctx); if (!c) throw new Error("no store"); return c; };

const title = (n: string) => n.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();

function useQMuseState() {
  const [mode, setMode] = useStored<Mode>("qmuse.mode", "normal");
  const [mine, setMine] = useStored<Song[]>("qmuse.songs", []);
  const [liked, setLiked] = useStored<string[]>("qmuse.liked", []);
  const [stats, setStats] = useStored<Stats>("qmuse.stats", {});
  const [catalog, setCatalog] = useState<Song[]>([]);
  const [toast, notify] = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  // recommendation settings
  const [scope, setScope] = useState<Scope>("uploads");
  const [featureSel, setFeatureSel] = useState<FeatureKey[]>(FEATURE_KEYS);
  const [layers, setLayers] = useState(1);
  const [shots, setShots] = useState<number | null>(null); // null = exact statevector
  const [useListening, setUseListening] = useState(true);
  const [result, setResult] = useState<QuantumResult | null>(null);
  const [resultSongs, setResultSongs] = useState<Song[]>([]);
  const [running, setRunning] = useState(false);

  useEffect(() => { warmEngine(); }, []);
  useEffect(() => { fetch("/api/catalog").then((r) => r.json()).then((d) => setCatalog(d.songs)).catch(() => notify("Could not load dataset", "err")); }, [notify]);

  // ---- audio (blob URLs live in memory only) ----
  const urls = useRef(new Map<string, string>());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const session = useRef({ id: "", secs: 0, cycle: 0, counted: false });
  const [, bump] = useState(0);

  const songById = useMemo(() => new Map([...mine, ...catalog].map((s) => [s.id, s])), [mine, catalog]);
  const hasAudio = (id: string) => urls.current.has(id);

  const endSession = useCallback(() => { session.current.secs = 0; }, []);

  const tick = useCallback((id: string, dt: number, dur: number) => {
    const ss = session.current;
    if (ss.id !== id) { ss.id = id; ss.secs = 0; ss.cycle = 0; ss.counted = false; }
    ss.secs += dt; ss.cycle += dt;
    const completed = !ss.counted && ss.cycle >= Math.min(30, dur * 0.5);
    if (completed) ss.counted = true;
    setStats((all) => {
      const s = { ...(all[id] ?? emptyStat()) };
      s.seconds += dt; s.longest = Math.max(s.longest, ss.secs); s.last = Date.now();
      if (completed) s.plays += 1;
      return { ...all, [id]: s };
    });
  }, [setStats]);

  const play = useCallback((id: string) => {
    const a = audioRef.current, url = urls.current.get(id);
    if (!a || !url) { notify("Audio for this song isn't loaded in this session — upload it again to play it.", "err"); return; }
    if (current === id) { if (a.paused) a.play(); else a.pause();
      return; }
    a.src = url; setCurrent(id); session.current = { id, secs: 0, cycle: 0, counted: false }; a.play();
  }, [current, notify]);

  // ---- adding songs ----
  const addFiles = useCallback(async (files: File[], titles?: string[]) => {
    if (!files.length) return;
    setBusy(`Analysing ${files.length} song${files.length > 1 ? "s" : ""}…`);
    try {
      const fd = new FormData(); files.forEach((f) => fd.append("files", f));
      const res = await fetch(engineUrl("analyze"), { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const added: Song[] = []; const failed: string[] = [];
      data.results.forEach((r: { ok: boolean; error?: string; features: Song["features"]; duration: number }, i: number) => {
        const f = files[i], id = `${titles ? "ex" : "up"}-${f.name}-${f.size}`;
        if (!r.ok) return failed.push(`${f.name}: ${r.error}`);
        urls.current.set(id, URL.createObjectURL(f));
        added.push({ id, title: titles?.[i] ?? title(f.name), source: titles ? "example" : "upload", features: r.features, duration: r.duration, estimated: false });
      });
      setMine((m) => [...m.filter((s) => !added.some((a) => a.id === s.id)), ...added]);
      bump((x) => x + 1);
      if (added.length) notify(`Added ${added.length} song${added.length > 1 ? "s" : ""} with measured audio features`);
      if (failed.length) notify(failed.join(" · "), "err");
    } catch (e) { notify(friendlyError(e), "err"); } finally { setBusy(null); }
  }, [notify, setMine]);

  const loadExamples = useCallback(async () => {
    setBusy("Loading example songs…");
    try {
      const manifest: { file: string; title: string }[] = await (await fetch("/examples/manifest.json")).json();
      const files = await Promise.all(manifest.map(async (m) => new File([await (await fetch(`/examples/${m.file}`)).blob()], m.file, { type: "audio/wav" })));
      setBusy(null);
      await addFiles(files, manifest.map((m) => m.title.replace(/^Illustrative: /, "")));
    } catch { setBusy(null); notify("Could not load examples", "err"); }
  }, [addFiles, notify]);

  const removeSong = (id: string) => {
    urls.current.delete(id); setMine((m) => m.filter((s) => s.id !== id)); setLiked((l) => l.filter((x) => x !== id));
    if (current === id) { audioRef.current?.pause(); setCurrent(null); }
  };
  const toggleLike = (id: string) => setLiked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  // ---- recommendation ----
  const pool = useMemo(() => (scope === "both" ? [...mine, ...catalog] : mine), [scope, mine, catalog]);

  const run = useCallback(async () => {
    const poolIds = new Set(pool.map((s) => s.id));
    const likedIn = liked.filter((id) => poolIds.has(id));
    if (!likedIn.length) return notify("Like at least one song in the chosen pool first.", "err");
    if (pool.length < 2) return notify("Add at least two songs first.", "err");
    if (featureSel.length < 2) return notify("Select at least two features.", "err");
    const taste: { id: string; weight: number }[] = []; const implicit = new Set<string>();
    for (const s of pool) {
      const e = engagement(stats[s.id], s.duration);
      if (liked.includes(s.id)) taste.push({ id: s.id, weight: 1 + 0.5 * e });
      else if (useListening && e >= 0.5) { taste.push({ id: s.id, weight: 0.5 * e }); implicit.add(s.id); }
    }
    setRunning(true);
    try {
      const res = await fetch(engineUrl("recommend"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          songs: pool.map((s) => ({ id: s.id, features: s.features, genre: s.genre, candidate: !implicit.has(s.id) })),
          liked: likedIn, taste, features: featureSel, layers, shots,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data); setResultSongs(pool);
    } catch (e) { notify(friendlyError(e), "err"); } finally { setRunning(false); }
  }, [pool, liked, stats, useListening, featureSel, layers, shots, notify]);

  return {
    mode, setMode, mine, catalog, songById, liked, toggleLike, stats, setStats, toast, notify, busy,
    scope, setScope, featureSel, setFeatureSel, layers, setLayers, shots, setShots, useListening, setUseListening,
    result, resultSongs, running, run, pool,
    audioRef, current, setCurrent, playing, setPlaying, repeat, setRepeat, play, tick, endSession, hasAudio,
    addFiles, loadExamples, removeSong, resetListening: () => setStats({}),
  };
}

export function QMuseProvider({ children }: { children: ReactNode }) {
  const s = useQMuseState();
  return <Ctx.Provider value={s}>{children}</Ctx.Provider>;
}
