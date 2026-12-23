"use client";
import { Fragment, useMemo, useState } from "react";
import { FEATURES, METHODS, type GateSpec, type MethodKey, type QuantumResult } from "@/lib/types";
import { Bar, Card, Empty } from "./ui";
import { useQMuse } from "./store";

const COL = 62, TOP = 36, GAP = 54;

function Circuit({ spec, n, labels, x }: { spec: GateSpec[]; n: number; labels: string[]; x: number[] }) {
  // lay out gates in columns: per layer → all RY, all RZ, then each CNOT in its own column
  const cols: GateSpec[][] = [];
  const layers = Math.max(...spec.map((g) => g.layer)) + 1;
  for (let l = 0; l < layers; l++) {
    const g = spec.filter((s) => s.layer === l);
    cols.push(g.filter((s) => s.gate === "RY"), g.filter((s) => s.gate === "RZ"), ...g.filter((s) => s.gate === "CNOT").map((c) => [c]));
  }
  const w = 212 + cols.length * COL, h = TOP + n * GAP;
  const y = (q: number) => TOP + q * GAP - 14;
  return (
    <div className="circuit-wrap">
      <svg width={w} height={h} role="img" aria-label="Quantum circuit diagram">
        {Array.from({ length: n }, (_, q) => (
          <g key={q}>
            <line x1={170} x2={w - 10} y1={y(q)} y2={y(q)} className="wire" />
            <text x={0} y={y(q) + 4} className="qlabel">q{q} · {labels[q]}</text>
            <text x={140} y={y(q) + 4} className="qlabel">|0⟩</text>
          </g>
        ))}
        {cols.map((col, ci) => {
          const cx = 212 + ci * COL;
          return col.map((g, gi) => {
            if (g.gate === "CNOT") {
              const [c, t] = g.wires;
              return <g key={`${ci}-${gi}`} className="cnot">
                <line x1={cx} x2={cx} y1={y(c)} y2={y(t)} />
                <circle cx={cx} cy={y(c)} r={5} className="ctrl" />
                <circle cx={cx} cy={y(t)} r={11} className="tgt" /><line x1={cx - 11} x2={cx + 11} y1={y(t)} y2={y(t)} /><line x1={cx} x2={cx} y1={y(t) - 11} y2={y(t) + 11} />
              </g>;
            }
            const ang = Math.PI * (g.factor ?? 1) * x[g.feature!];
            return <g key={`${ci}-${gi}`} className={`gate ${g.gate}`}>
              <rect x={cx - 25} y={y(g.wires[0]) - 16} width={50} height={32} rx={7} />
              <text x={cx} y={y(g.wires[0]) - 2} textAnchor="middle" className="gname">{g.gate}</text>
              <text x={cx} y={y(g.wires[0]) + 11} textAnchor="middle" className="gang">{ang.toFixed(2)}</text>
            </g>;
          });
        })}
      </svg>
    </div>
  );
}

const matrixOf = (r: QuantumResult, m: MethodKey) => (m === "quantum" ? r.kernel.matrix : m === "cosine" ? r.kernel.cosine : r.kernel.rbf);

function Heat({ ids, r, titles, method }: { ids: string[]; r: QuantumResult; titles: Map<string, string>; method: MethodKey }) {
  const idx = new Map(r.kernel.ids.map((id, i) => [id, i]));
  const M = matrixOf(r, method)!; const c = 26;
  return (
    <div className="heat" style={{ gridTemplateColumns: `140px repeat(${ids.length}, ${c}px)` }}>
      <span />{ids.map((id) => <span key={id} className="hx" title={titles.get(id)}>{(titles.get(id) ?? "").slice(0, 8)}</span>)}
      {ids.map((a) => (<Fragment key={a}>
        <span className="hy">{titles.get(a)}</span>
        {ids.map((b) => { const v = M[idx.get(a)!][idx.get(b)!]; return <span key={a + b} className="hc" title={`${titles.get(a)} ↔ ${titles.get(b)}: ${(v * 100).toFixed(1)}%`} style={{ background: `rgba(255,255,255,${0.08 + v * 0.92})` }} />; })}
      </Fragment>))}
    </div>
  );
}

export default function QuantumLab() {
  const q = useQMuse();
  const r = q.result;
  const expert = q.mode === "expert";
  const songs = useMemo(() => new Map(q.resultSongs.map((s) => [s.id, s])), [q.resultSongs]);
  const titles = useMemo(() => new Map(q.resultSongs.map((s) => [s.id, s.title])), [q.resultSongs]);
  const [sel, setSel] = useState<string>("");
  const [pair, setPair] = useState<string>("");
  const [hm, setHm] = useState<MethodKey>("quantum");

  if (!r) return <Empty icon="⚛" title="The circuit appears after your first run" text="Like a few songs and press “Get recommendations” — then come back to see exactly how each song is encoded into qubits."
    action={<button className="btn primary" onClick={q.run} disabled={q.running}>{q.running ? "Running…" : "Run it now"}</button>} />;

  const c = r.circuit;
  const mine = q.resultSongs.filter((s) => !s.estimated);
  const options = (mine.length ? mine : q.resultSongs).slice(0, 60);
  const sid = sel && songs.has(sel) ? sel : options[0]?.id;
  const xs = r.normalized[sid];
  const labels = r.features.map((f) => f.label);
  const tops = r.top_states[sid];
  const pid = pair && songs.has(pair) ? pair : r.ranking[0]?.id ?? sid;
  const pairScore = (m: MethodKey) => { const M = matrixOf(r, m); return M ? M[r.kernel.ids.indexOf(sid)][r.kernel.ids.indexOf(pid)] : null; };
  const fid = pairScore("quantum");
  const heatIds = r.kernel.matrix ? [...new Set([...q.liked.filter((id) => songs.has(id)), ...r.ranking.map((x) => x.id)])].slice(0, 16) : [];
  const raw = songs.get(sid)!.features;

  return (
    <div className="stack">
      <section className="quantum-hero">
        <div>
          <h2>How a song becomes a quantum state</h2>
          <ol className="steps">
            <li><b>Measure</b> {c.qubits} audio features and scale each to 0–1.</li>
            <li><b>Encode</b> each feature into its own qubit by rotating it (RY, RZ), then link neighbours with <b>CNOT</b> gates.</li>
            <li><b>Compare</b> two songs by running one circuit forwards and the other backwards — the chance of returning to |0…0⟩ is their <b>similarity</b>.</li>
          </ol>
        </div>
        <div className="qstats">
          <div><b>{c.qubits}</b><span>qubits</span></div>
          <div><b>{c.cnots}</b><span>CNOT gates</span></div>
          <div><b>{c.rotations}</b><span>rotations</span></div>
          <div><b>{c.encoding_circuits + c.verification_circuits}</b><span>circuits run</span></div>
        </div>
      </section>

      <Card title="The circuit" hint="Every song runs through this same circuit; only the rotation angles change. Numbers inside the gates are the angles (radians) for the selected song."
        right={<select className="input sm" value={sid} onChange={(e) => setSel(e.target.value)} aria-label="Song to display">{options.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select>}>
        <Circuit spec={c.spec} n={c.qubits} labels={labels} x={xs} />
        <p className="legend small"><i className="lg RY" />RY tilt (π/2·x) <i className="lg RZ" />RZ phase (π/4·x) <i className="lg cn" />CNOT entangles neighbours</p>
      </Card>

      <div className="grid2">
        <Card title="Input → quantum circuit" hint={`Features of “${songs.get(sid)!.title}”`}>
          <ul className="io">
            {r.features.map((f, i) => (
              <li key={f.key}><span>q{i} · {f.label}</span><Bar value={xs[i]} /><b>{xs[i].toFixed(2)}</b>
                {expert && <small className="muted">{raw[f.key].toFixed(FEATURES.find((x) => x.key === f.key)!.digits)} {FEATURES.find((x) => x.key === f.key)!.unit}</small>}</li>
            ))}
          </ul>
        </Card>
        <Card title="Circuit → output" hint={`Most likely measurement outcomes of the encoded state (${c.hilbert_dim} possible).`}>
          <ul className="io">
            {tops.map((t) => <li key={t.bits}><span className="mono">|{t.bits}⟩</span><Bar value={t.p / tops[0].p} color="var(--cyan)" /><b>{(t.p * 100).toFixed(1)}%</b></li>)}
          </ul>
          <div className="pairbox">
            <span className="muted small">Similarity of this song to</span>
            <select className="input sm" value={pid} onChange={(e) => setPair(e.target.value)}>
              {q.resultSongs.slice(0, 120).filter((s) => s.id !== sid).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            <b className="big accent">{fid === null ? "—" : `${(fid * 100).toFixed(1)}%`}</b>
          </div>
          {fid !== null && <ul className="plain pair-scores">{METHODS.map((m) => <li key={m.key}><span className="muted">{m.label}</span><b>{((pairScore(m.key) ?? 0) * 100).toFixed(1)}%</b></li>)}</ul>}
        </Card>
      </div>

      <Card title="Extracted feature matrix" hint="Raw values measured from audio (or estimated for dataset songs), and the 0–1 values fed into the qubits.">
        <div className="table-wrap"><table className="tbl">
          <thead><tr><th>Song</th>{r.features.map((f) => <th key={f.key}>{f.label}</th>)}</tr></thead>
          <tbody>{q.resultSongs.filter((s) => !s.estimated || q.resultSongs.length <= 30).concat(q.resultSongs.some((s) => s.estimated) && q.resultSongs.length > 30 ? q.resultSongs.filter((s) => s.estimated).slice(0, 8) : []).map((s) => (
            <tr key={s.id}><td>{s.title}{s.estimated && <span className="tag amber">est.</span>}</td>
              {r.features.map((f, i) => <td key={f.key}>{expert ? <>{s.features[f.key].toFixed(FEATURES.find((x) => x.key === f.key)!.digits)}<small className="muted"> → {r.normalized[s.id][i].toFixed(2)}</small></> : r.normalized[s.id][i].toFixed(2)}</td>)}</tr>))}
          </tbody></table></div>
        {q.resultSongs.some((s) => s.estimated) && <p className="muted small">Showing your songs plus 8 sample dataset rows; all {q.resultSongs.length} songs were encoded.</p>}
      </Card>

      {expert && (<>
        {heatIds.length > 1 && <Card title="Similarity matrix (liked + top recommendations)" hint="Brighter = more similar. Hover a cell for the value. Switch method to compare kernels."
          right={<div className="seg">{METHODS.map((m) => <button key={m.key} className={hm === m.key ? "on" : ""} onClick={() => setHm(m.key)}>{m.label}</button>)}</div>}>
          <Heat ids={heatIds} r={r} titles={titles} method={hm} /></Card>}
        <Card title="Verification & backend">
          <ul className="plain">
            <li><span>Backend</span><span>{r.backend}</span></li>
            <li><span>Circuits executed</span><span>{c.encoding_circuits} encoding + {c.verification_circuits} compute-uncompute checks · {c.pairs_scored} song↔liked pairs scored · {r.seconds}s</span></li>
            <li><span>Max |circuit − statevector| error</span><span className="mono">{r.max_check_error.toExponential(1)}</span></li>
            <li><span>Circuit depth</span><span className="mono">{c.depth} ({c.layers} layer{c.layers > 1 ? "s" : ""} × (RY, RZ + {c.qubits - 1} chained CNOTs))</span></li>
            <li><span>Measurement</span><span className="mono">{r.timing.shots}</span></li>
            <li><span>Normalisation</span><span>min–max per feature across the {q.resultSongs.length} songs in this run</span></li>
          </ul>
          <pre className="draw">{c.text}</pre>
        </Card>
      </>)}

      <Card title="Limitations — please read" className="warn">
        <ul className="limits">
          <li><b>Audio features are simple.</b> Six summary statistics (tempo, loudness, brightness, noisiness, timbre, rhythmic drive) from the first 90 s cannot capture melody, lyrics, language, or raga structure.</li>
          <li><b>Dataset songs are estimated.</b> The 200-song dataset has no audio; its features are generated from genre and mood, so recommendations that include them reflect genre/mood profiles, not the recordings.</li>
          <li><b>Example songs are synthetic.</b> The “Raga of Revenge style” clips are generated tones and drums that mimic a dark, fast, percussive profile; they are not the real song.</li>
          <li><b>The quantum part is simulated.</b> Circuits run on PennyLane&apos;s exact classical simulator ({c.qubits} qubits is trivial for it). There is no quantum hardware, noise, or speed-up, and the same ranking could be reached with a classical kernel{expert ? " (cosine shown for comparison)" : ""}.</li>
          <li><b>Min–max scaling depends on your library.</b> Adding or removing songs changes the normalisation and can shift scores.</li>
        </ul>
      </Card>
    </div>
  );
}
