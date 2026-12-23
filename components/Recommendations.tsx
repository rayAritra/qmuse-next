"use client";
import { useState } from "react";
import { FEATURES, METHODS, type MethodKey } from "@/lib/types";
import { Bar, Card, Empty } from "./ui";
import { useQMuse } from "./store";

const band = (p: number) => (p >= 0.6 ? ["Very close", "var(--green)"] : p >= 0.3 ? ["Close", "var(--cyan)"] : p >= 0.1 ? ["Loose", "var(--amber)"] : ["Distant", "var(--muted)"]);

export default function Recommendations() {
  const q = useQMuse();
  const expert = q.mode === "expert";
  const likedCount = q.pool.filter((s) => q.liked.includes(s.id)).length;
  const r = q.result;
  const songs = new Map(q.resultSongs.map((s) => [s.id, s]));
  const [method, setMethod] = useState<MethodKey>("quantum");
  const recs = r?.ranking.slice(0, expert ? 15 : 6) ?? [];

  return (
    <div className="stack">
      <Card title="Find songs you'll like" hint={`Taste signal: ${likedCount} liked song${likedCount === 1 ? "" : "s"} in the current pool.`}
        right={<button className="btn primary" onClick={q.run} disabled={q.running}>{q.running ? "Running quantum circuits…" : "✦ Get recommendations"}</button>}>
        <div className="controls">
          <label className="ctl"><span>Search scope</span>
            <div className="seg">
              <button className={q.scope === "uploads" ? "on" : ""} onClick={() => q.setScope("uploads")}>My songs</button>
              <button className={q.scope === "both" ? "on" : ""} onClick={() => q.setScope("both")}>My songs + dataset</button>
            </div>
          </label>
          <label className="ctl check"><input type="checkbox" checked={q.useListening} onChange={(e) => q.setUseListening(e.target.checked)} />
            <span>Use my listening habits <small className="muted">— songs you replay a lot count as a lighter “like”</small></span></label>
        </div>
        {expert && (
          <div className="controls expert-box">
            <div className="ctl"><span>Features → qubits (one qubit per feature)</span>
              <div className="chips">
                {FEATURES.map((f) => {
                  const on = q.featureSel.includes(f.key);
                  return <button key={f.key} className={`chip ${on ? "on" : ""}`} title={f.plain}
                    onClick={() => q.setFeatureSel(on ? q.featureSel.filter((k) => k !== f.key) : [...q.featureSel, f.key])}>{f.label}</button>;
                })}
              </div></div>
            <div className="ctl"><span>Circuit layers: {q.layers}</span>
              <input type="range" min={1} max={3} value={q.layers} onChange={(e) => q.setLayers(+e.target.value)} /></div>
            <div className="ctl"><span>Measurement</span>
              <div className="seg">
                <button className={q.shots === null ? "on" : ""} onClick={() => q.setShots(null)}>Exact statevector</button>
                <button className={q.shots !== null ? "on" : ""} onClick={() => q.setShots(q.shots ?? 1024)}>Sampled shots</button>
              </div>
              {q.shots !== null && <><span>{q.shots} shots per circuit</span>
                <input type="range" min={256} max={4096} step={256} value={q.shots} onChange={(e) => q.setShots(+e.target.value)} /></>}
            </div>
          </div>
        )}
      </Card>

      {!r ? (
        <Empty icon="⚛" title="No recommendations yet" text="Add songs, like a few, then press “Get recommendations”. The quantum circuit compares every song's audio fingerprint to the ones you liked." />
      ) : (
        <Card title={`Recommended for you`} hint={`Ranked by quantum similarity to your liked songs · ${r.ranking.length} candidates scored · ${r.seconds}s`}>
          <ol className="recs">
            {recs.map((rec) => {
              const s = songs.get(rec.id)!, closest = songs.get(rec.closest.id);
              const [label, color] = band(rec.score);
              const top = Object.entries(rec.match).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => FEATURES.find((f) => f.key === k)!.label.toLowerCase());
              return (
                <li key={rec.id} className="rec">
                  <div className="rank">{rec.rank}</div>
                  <div className="rec-main">
                    <div className="row-t"><b>{s.title}</b>{s.artist && <span className="muted"> · {s.artist}</span>}{s.estimated && <span className="tag amber">estimated</span>}</div>
                    <div className="muted small">Similar {top.join(" & ")} to <b>{closest?.title}</b> ({Math.round(rec.closest.similarity * 100)}% match)</div>
                    {expert && <div className="matchgrid">{Object.entries(rec.match).map(([k, v]) => <span key={k}><em>{FEATURES.find((f) => f.key === k)!.label}</em><Bar value={v} color="var(--cyan)" /><small>{v.toFixed(2)}</small></span>)}</div>}
                  </div>
                  <div className="score"><b style={{ color: color as string }}>{(rec.score * 100).toFixed(rec.score < 0.1 ? 1 : 0)}%</b><span className="small muted">{label}</span>
                    {expert && <span className="small muted">cosine {(rec.cosine * 100).toFixed(0)}%</span>}</div>
                  <button className="btn ghost sm" disabled={!q.hasAudio(s.id)} onClick={() => q.play(s.id)}>▶</button>
                </li>
              );
            })}
          </ol>
          {r.ranking.length === 0 && <p className="muted">No unliked songs left to recommend — add more songs.</p>}
        </Card>
      )}

      {r && (
        <Card title="Quantum vs classical methods" hint="The same liked songs scored three ways on identical normalised features. Differences show where the quantum kernel agrees or disagrees with classical baselines.">
          <div className="seg wide-seg" role="tablist">
            {METHODS.map((m) => <button key={m.key} role="tab" className={method === m.key ? "on" : ""} onClick={() => setMethod(m.key)}>{m.label}</button>)}
          </div>
          <table className="tbl compact"><thead><tr><th>#</th><th>Title</th>{expert && <th>Genre</th>}<th>Similarity</th></tr></thead>
            <tbody>{r.methods[method].slice(0, expert ? 10 : 5).map((m, i) => {
              const s = songs.get(m.id)!;
              const inQ = r.methods.quantum.slice(0, 10).some((x) => x.id === m.id);
              return <tr key={m.id}><td>{i + 1}</td><td>{s.title}{s.artist && <span className="muted"> · {s.artist}</span>}{method !== "quantum" && !inQ && <span className="tag amber" title="Not in the quantum top 10">differs</span>}</td>
                {expert && <td className="muted">{s.genre ?? "—"}</td>}<td>{(m.score * 100).toFixed(1)}%</td></tr>;
            })}</tbody></table>
          {(() => { const a = new Set(r.methods.quantum.slice(0, 10).map((x) => x.id)); return <p className="muted small">Top-10 overlap with quantum: Cosine {r.methods.cosine.filter((x) => a.has(x.id)).length}/10 · RBF {r.methods.rbf.filter((x) => a.has(x.id)).length}/10</p>; })()}
        </Card>
      )}

      {r && expert && (
        <Card title="Controlled comparison" hint="Ranking metrics for each method, plus runtime and circuit settings.">
          {r.evaluation ? (
            <div className="table-wrap"><table className="tbl compact"><thead><tr><th>Method</th><th>Precision@{r.evaluation.k}</th><th>Recall@{r.evaluation.k}</th><th>NDCG@{r.evaluation.k}</th><th>Diversity</th></tr></thead>
              <tbody>{r.evaluation.rows.map((m) => <tr key={m.method}><td>{METHODS.find((x) => x.key === m.method)!.label}</td><td>{m.precision.toFixed(3)}</td><td>{m.recall.toFixed(3)}</td><td>{m.ndcg.toFixed(3)}</td><td>{m.diversity.toFixed(3)}</td></tr>)}</tbody></table></div>
          ) : <p className="muted">Metrics need genre labels: include the dataset (“My songs + dataset”) and like at least one dataset song.</p>}
          {r.evaluation && <p className="muted small">Relevance proxy: a song is “relevant” if it {r.evaluation.proxy} ({r.evaluation.relevant} relevant). This is not real user feedback — replace it with held-out likes or ratings before drawing research conclusions.</p>}
          <ul className="plain">
            <li><span>Kernel runtime (quantum / cosine / RBF)</span><span className="mono">{r.timing.quantum_seconds}s / {r.timing.cosine_seconds}s / {r.timing.rbf_seconds}s</span></li>
            <li><span>Circuit depth</span><span className="mono">{r.timing.circuit_depth}</span></li>
            <li><span>Measurement</span><span className="mono">{r.timing.shots}{r.timing.shot_error !== null && ` · mean sampling error ${r.timing.shot_error}`}</span></li>
            <li><span>Catalogue coverage of the three top-10 lists</span><span className="mono">{(r.timing.coverage * 100).toFixed(1)}%</span></li>
          </ul>
        </Card>
      )}
    </div>
  );
}
