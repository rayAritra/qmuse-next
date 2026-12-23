import { FEATURES, type FeatureKey, type Song } from "./types";

export type Stat = { plays: number; seconds: number; longest: number; last: number };
export type Stats = Record<string, Stat>;
export const emptyStat = (): Stat => ({ plays: 0, seconds: 0, longest: 0, last: 0 });

/** 0..1 engagement: repeated full plays and total time relative to song length. */
export function engagement(s: Stat | undefined, duration: number) {
  if (!s || !duration) return 0;
  return Math.min(1, s.plays * 0.25 + s.seconds / (duration * 6));
}

export const fmt = (sec: number) => {
  sec = Math.round(sec);
  return sec >= 3600 ? `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
};

export function insights(songs: Song[], stats: Stats) {
  const heard = songs.filter((s) => (stats[s.id]?.seconds ?? 0) > 0);
  const by = (f: (s: Song) => number) => heard.reduce<Song | null>((b, s) => (!b || f(s) > f(b) ? s : b), null);
  const rep = by((s) => stats[s.id].plays);
  const mostRepeated = rep && stats[rep.id].plays > 0 ? rep : null;
  const longestSession = by((s) => stats[s.id].longest);
  const mostTime = by((s) => stats[s.id].seconds);

  // Longest listen among the "high" third of the library for each feature
  const perFeature = FEATURES.map((f) => {
    const sorted = [...songs].sort((a, b) => a.features[f.key] - b.features[f.key]);
    const cut = sorted[Math.floor(sorted.length * (2 / 3))]?.features[f.key] ?? Infinity;
    const high = songs.filter((s) => s.features[f.key] >= cut && (stats[s.id]?.seconds ?? 0) > 0);
    const top = high.reduce<Song | null>((b, s) => (!b || stats[s.id].seconds > stats[b.id].seconds ? s : b), null);
    return { feature: f, song: top, seconds: top ? stats[top.id].seconds : 0 };
  });

  // Listening-weighted taste profile vs library average (both min-max scaled over the library)
  const total = heard.reduce((a, s) => a + stats[s.id].seconds, 0);
  const profile = FEATURES.map((f) => {
    const vals = songs.map((s) => s.features[f.key]);
    const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
    const norm = (s: Song) => (s.features[f.key] - lo) / span;
    return {
      key: f.key as FeatureKey, label: f.label,
      library: songs.reduce((a, s) => a + norm(s), 0) / (songs.length || 1),
      you: total ? heard.reduce((a, s) => a + norm(s) * stats[s.id].seconds, 0) / total : null,
    };
  });
  return { heard: heard.length, total, mostRepeated, longestSession, mostTime, perFeature, profile };
}
