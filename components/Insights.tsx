"use client";
import { useMemo } from "react";
import { fmt, insights } from "@/lib/listening";
import { Bar, Card, Empty } from "./ui";
import { useQMuse } from "./store";

export default function Insights() {
  const q = useQMuse();
  const songs = q.mine;
  const ins = useMemo(() => insights(songs, q.stats), [songs, q.stats]);
  if (!songs.length) return <Empty icon="📈" title="Nothing to analyse yet" text="Add songs in the Library tab, press play, and your listening habits will show up here." />;
  const tile = (label: string, song: typeof ins.mostRepeated, value: string) => (
    <div className="tile"><span className="muted small">{label}</span><b>{song ? song.title : "—"}</b><span className="tile-v">{song ? value : "Play something first"}</span></div>
  );
  return (
    <div className="stack">
      <Card title="Your listening habits" hint="Tracked in this browser while you play songs. A “play” counts once you've heard half the song (or 30 s). Repeat mode counts every loop."
        right={<button className="btn ghost sm" onClick={q.resetListening}>Reset</button>}>
        <div className="tiles">
          {tile("Most repeated song", ins.mostRepeated, `${ins.mostRepeated ? q.stats[ins.mostRepeated.id].plays : 0} plays`)}
          {tile("Longest single listen", ins.longestSession, ins.longestSession ? fmt(q.stats[ins.longestSession.id].longest) : "")}
          {tile("Most total time", ins.mostTime, ins.mostTime ? fmt(q.stats[ins.mostTime.id].seconds) : "")}
          <div className="tile"><span className="muted small">Total listening</span><b>{fmt(ins.total)}</b><span className="tile-v">{ins.heard} of {songs.length} songs played</span></div>
        </div>
      </Card>

      <Card title="Longest listen by sound quality" hint="Among your “high” songs for each audio feature (top third of your library), the one you've listened to longest.">
        <ul className="plain">
          {ins.perFeature.map(({ feature, song, seconds }) => (
            <li key={feature.key}><span><b>High {feature.label.toLowerCase()}</b><small className="muted"> — {feature.plain.toLowerCase()}</small></span>
              <span>{song ? <>{song.title} <b className="accent">{fmt(seconds)}</b></> : <span className="muted">no listens yet</span>}</span></li>
          ))}
        </ul>
      </Card>

      <Card title="Your taste profile" hint="Average sound of what you actually listen to (weighted by listening time) versus your whole library.">
        {ins.profile[0].you === null ? <p className="muted">Play a few songs to build your profile.</p> : (
          <div className="profile">{ins.profile.map((p) => (
            <div key={p.key}><span>{p.label}</span>
              <div><Bar value={p.library} color="var(--muted)" /><Bar value={p.you ?? 0} color="var(--violet)" /></div>
              <small className="muted">{(p.you ?? 0) > p.library + 0.08 ? "you prefer higher" : (p.you ?? 0) < p.library - 0.08 ? "you prefer lower" : "about average"}</small></div>
          ))}<p className="legend"><i style={{ background: "var(--muted)" }} />Library <i style={{ background: "var(--violet)" }} />You</p></div>
        )}
      </Card>
    </div>
  );
}
