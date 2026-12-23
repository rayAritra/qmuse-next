"use client";
import { useMemo, useRef, useState } from "react";
import { Card, Empty } from "./ui";
import SongRow, { rangesOf } from "./SongRow";
import { useQMuse } from "./store";

export default function Library() {
  const q = useQMuse();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("");
  const [limit, setLimit] = useState(20);
  const ranges = useMemo(() => (q.mine.length ? rangesOf(q.mine) : undefined), [q.mine]);
  const genres = useMemo(() => [...new Set(q.catalog.map((s) => s.genre!))].sort(), [q.catalog]);
  const filtered = useMemo(() => q.catalog.filter((s) =>
    (!genre || s.genre === genre) && `${s.title} ${s.artist} ${s.genre} ${s.mood}`.toLowerCase().includes(search.toLowerCase())), [q.catalog, genre, search]);

  return (
    <div className="stack">
      <Card title="1 · Add your songs" hint="Audio is analysed for tempo, energy, brightness and more. Nothing is judged by title or artist.">
        <div className={`drop ${drag ? "over" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); q.addFiles([...e.dataTransfer.files]); }}
          onClick={() => input.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && input.current?.click()}>
          <div className="drop-i">♫</div>
          <b>Drop audio files here or click to browse</b>
          <span className="muted small">MP3 · WAV · FLAC · OGG · up to 15 files, 40 MB each</span>
          <input ref={input} type="file" accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a" multiple hidden onChange={(e) => { q.addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
        </div>
        <div className="actions">
          <button className="btn ghost" onClick={q.loadExamples} disabled={!!q.busy}>✦ Try 8 example songs (Raga of Revenge style)</button>
          <span className="muted small">Examples are short synthetic clips made for this demo — not the real recordings.</span>
        </div>
      </Card>

      <Card title={`2 · Your songs${q.mine.length ? ` (${q.mine.length})` : ""}`} hint="Tap the heart on songs you like. Bars show how each song compares with the rest of your library.">
        {q.mine.length === 0 ? (
          <Empty icon="🎧" title="No songs yet" text="Upload a few tracks or load the example set to get started." />
        ) : (
          <ul className="list">{q.mine.map((s) => <SongRow key={s.id} song={s} ranges={ranges} onRemove={() => q.removeSong(s.id)} />)}</ul>
        )}
      </Card>

      <Card title={`Dataset catalogue (${q.catalog.length} songs)`} hint="Optional. These songs have no audio, so their features are estimated from genre and mood. Enable them under Recommendations → “Search scope”.">
        <div className="filters">
          <input className="input" placeholder="Search title, artist, mood…" value={search} onChange={(e) => { setSearch(e.target.value); setLimit(20); }} />
          <select className="input" value={genre} onChange={(e) => { setGenre(e.target.value); setLimit(20); }}>
            <option value="">All genres</option>{genres.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
        <ul className="list">{filtered.slice(0, limit).map((s) => <SongRow key={s.id} song={s} />)}</ul>
        {limit < filtered.length && <button className="btn ghost wide" onClick={() => setLimit(limit + 30)}>Show more ({filtered.length - limit} left)</button>}
      </Card>
    </div>
  );
}
