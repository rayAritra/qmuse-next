import { readFileSync } from "node:fs";
import path from "node:path";
import type { FeatureVector, Song } from "./types";

type Delta = [number, number, number, number, number, number]; // tempo, energy, brightness, noisiness, timbre, rhythm
const BASE: Delta = [110, 0.15, 2400, 0.06, -150, 0.85];

// Descriptors are ESTIMATED from genre keywords + mood (the dataset has no audio). Units match the librosa extractor.
const GENRE: [RegExp, Delta][] = [
  [/hip-hop|rap/i, [-12, 0.08, 400, 0.015, 60, 0.2]],
  [/rock/i, [18, 0.1, 600, 0.012, 80, 0.15]],
  [/dance/i, [14, 0.05, 500, 0.01, 40, 0.3]],
  [/mass/i, [26, 0.12, 700, 0.01, 90, 0.2]],
  [/pop/i, [6, 0.02, 250, 0.005, 10, 0.1]],
  [/ghazal|classical|melody|film/i, [-26, -0.06, -600, -0.02, -50, -0.25]],
  [/folk/i, [-4, -0.01, -200, -0.008, -20, 0]],
  [/indie/i, [-6, -0.03, -250, -0.008, -20, -0.1]],
];
const MOOD: Record<string, Delta> = {
  Aggressive: [14, 0.1, 500, 0.02, 60, 0.3], Intense: [12, 0.09, 450, 0.015, 50, 0.25], Powerful: [12, 0.09, 450, 0.012, 50, 0.2],
  Confident: [6, 0.05, 250, 0.008, 30, 0.12], Energetic: [14, 0.07, 400, 0.012, 40, 0.25], Party: [14, 0.06, 400, 0.01, 30, 0.3],
  Celebratory: [10, 0.05, 300, 0.008, 25, 0.2], Playful: [8, 0.03, 250, 0.008, 15, 0.15], Happy: [8, 0.03, 250, 0.006, 15, 0.1],
  Motivational: [8, 0.05, 300, 0.008, 25, 0.15], Carefree: [4, 0.01, 150, 0.004, 5, 0.05], Uplifting: [6, 0.03, 200, 0.005, 10, 0.1],
  Free_spirited: [6, 0.03, 200, 0.005, 10, 0.1], Grand: [2, 0.06, 300, 0.004, 25, 0.1], Dramatic: [0, 0.05, 150, 0.003, 20, 0.1],
  Romantic: [-6, -0.02, -100, -0.004, -10, -0.05], Sensual: [-4, -0.01, -50, -0.002, -5, 0], Tender: [-14, -0.05, -350, -0.012, -30, -0.2],
  Melancholic: [-14, -0.05, -350, -0.012, -30, -0.2], Sad: [-14, -0.05, -350, -0.012, -30, -0.2], Heartbreak: [-16, -0.06, -400, -0.014, -35, -0.2],
  Emotional: [-8, -0.02, -150, -0.006, -10, -0.1], Nostalgic: [-10, -0.03, -250, -0.008, -20, -0.12], Reflective: [-12, -0.04, -300, -0.01, -25, -0.15],
  Introspective: [-8, -0.01, -100, -0.004, 10, -0.05], Longing: [-12, -0.04, -300, -0.01, -25, -0.15], Hopeful: [0, 0.01, 50, 0, 0, 0],
  Chill: [-14, -0.05, -300, -0.01, -30, -0.2], Devotional: [-20, -0.06, -450, -0.015, -40, -0.25],
};

function hash(s: string) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function noise(id: string, k: number) { const x = Math.sin(hash(id) * 0.0001 + k * 12.9898) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; } // -1..1, deterministic
const SPREAD: Delta = [5, 0.015, 150, 0.006, 15, 0.08];

function parseRow(line: string) {
  const [id, title, artist, dur, genre, mood] = line.split(",");
  const [m, s] = dur.split(":").map(Number);
  return { id: id.trim(), title: title.trim(), artist: artist.trim(), duration: m * 60 + s, genre: genre.trim(), mood: mood.trim() };
}

let cache: Song[] | null = null;
export function loadCatalog(): Song[] {
  if (cache) return cache;
  const lines = readFileSync(path.join(process.cwd(), "data", "songs.csv"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean).slice(1);
  cache = lines.map(parseRow).map((r) => {
    const v = [...BASE] as Delta;
    for (const [re, d] of GENRE) if (re.test(r.genre)) d.forEach((x, i) => (v[i] += x));
    (MOOD[r.mood.replace("-", "_")] ?? [0, 0, 0, 0, 0, 0]).forEach((x, i) => (v[i] += x));
    v.forEach((_, i) => (v[i] += noise(r.id, i) * SPREAD[i]));
    const [tempo, energy, brightness, noisiness, timbre, rhythm] = v;
    const features: FeatureVector = {
      tempo, energy: Math.max(0.03, energy), brightness: Math.max(600, brightness),
      noisiness: Math.max(0.015, noisiness), timbre, rhythm: Math.max(0.2, rhythm),
    };
    return { id: r.id, title: r.title, artist: r.artist, source: "catalog", features, duration: r.duration, genre: r.genre, mood: r.mood, estimated: true } as Song;
  });
  return cache;
}
