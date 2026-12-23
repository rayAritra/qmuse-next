"use client";
import { FEATURES, type Song } from "@/lib/types";
import { fmt } from "@/lib/listening";
import { Bar, Heart } from "./ui";
import { useQMuse } from "./store";

export type Ranges = Record<string, [number, number]>;
export const rangesOf = (songs: Song[]): Ranges =>
  Object.fromEntries(FEATURES.map((f) => { const v = songs.map((s) => s.features[f.key]); return [f.key, [Math.min(...v), Math.max(...v)]]; }));

export default function SongRow({ song, ranges, onRemove, children }: { song: Song; ranges?: Ranges; onRemove?: () => void; children?: React.ReactNode }) {
  const q = useQMuse();
  const st = q.stats[song.id];
  const playable = q.hasAudio(song.id);
  return (
    <li className={`row ${q.current === song.id ? "now" : ""}`}>
      <button className="play-btn sm" disabled={!playable} onClick={() => q.play(song.id)} title={playable ? "Play" : "No audio in this session"}>
        {q.current === song.id && q.playing ? "❚❚" : "▶"}
      </button>
      <div className="row-main">
        <div className="row-t">
          <b>{song.title}</b>
          {song.artist && <span className="muted"> · {song.artist}</span>}
          {song.source === "example" && <span className="tag violet">example</span>}
          {song.estimated && <span className="tag amber" title="Estimated from genre & mood — dataset has no audio">estimated</span>}
        </div>
        <div className="muted small">
          {song.genre ? `${song.genre} · ${song.mood} · ` : ""}{fmt(song.duration)}
          {st ? ` · ▶ ${st.plays}× · ${fmt(st.seconds)} listened` : ""}
        </div>
        {ranges && (
          <div className="minibars">
            {FEATURES.map((f) => {
              const [lo, hi] = ranges[f.key];
              return <span key={f.key} title={`${f.label}: ${song.features[f.key].toFixed(f.digits)} ${f.unit}`}><em>{f.label.slice(0, 4)}</em><Bar value={(song.features[f.key] - lo) / (hi - lo || 1)} /></span>;
            })}
          </div>
        )}
        {children}
      </div>
      {onRemove && <button className="icon-btn" onClick={onRemove} aria-label="Remove song" title="Remove">✕</button>}
      <Heart on={q.liked.includes(song.id)} onClick={() => q.toggleLike(song.id)} />
    </li>
  );
}
