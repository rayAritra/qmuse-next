/* eslint-disable react-hooks/refs -- the store object carries the audio ref; it is only read in event handlers */
"use client";
import { useRef } from "react";
import { useQMuse } from "./store";
import { fmt } from "@/lib/listening";

export default function PlayerBar() {
  const q = useQMuse();
  const last = useRef(0);
  const song = q.current ? q.songById.get(q.current) : null;
  return (
    <div className={`player ${song ? "show" : ""}`}>
      <audio
        ref={q.audioRef}
        onPlay={() => { q.setPlaying(true); last.current = q.audioRef.current?.currentTime ?? 0; }}
        onPause={() => { q.setPlaying(false); q.endSession(); }}
        onSeeking={() => { last.current = q.audioRef.current?.currentTime ?? 0; }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime, dt = t - last.current; last.current = t;
          if (q.current && dt > 0 && dt < 1.5 && !e.currentTarget.paused) q.tick(q.current, dt, e.currentTarget.duration || song?.duration || 60);
        }}
        onEnded={(e) => {
          if (q.repeat) { e.currentTarget.currentTime = 0; last.current = 0; e.currentTarget.play(); } // new play cycle
          else { q.setPlaying(false); q.endSession(); }
        }}
      />
      {song && (
        <>
          <button className="play-btn" onClick={() => q.play(song.id)} aria-label={q.playing ? "Pause" : "Play"}>{q.playing ? "❚❚" : "▶"}</button>
          <div className="player-t"><b>{song.title}</b><span className="muted">
            {q.stats[song.id] ? `${q.stats[song.id].plays} plays · ${fmt(q.stats[song.id].seconds)} listened` : "Now playing"}</span></div>
          <button className={`chip ${q.repeat ? "on" : ""}`} onClick={() => q.setRepeat(!q.repeat)} title="Repeat the song — repeated plays count as a taste signal">⟲ Repeat</button>
        </>
      )}
    </div>
  );
}
