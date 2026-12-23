"use client";
import { useState } from "react";
import { QMuseProvider, useQMuse } from "./store";
import Library from "./Library";
import Recommendations from "./Recommendations";
import Insights from "./Insights";
import QuantumLab from "./QuantumLab";
import PlayerBar from "./PlayerBar";

const TABS = [
  { id: "library", label: "Library", icon: "♫" },
  { id: "recs", label: "Recommendations", icon: "✦" },
  { id: "listen", label: "Listening", icon: "◔" },
  { id: "quantum", label: "Quantum circuit", icon: "⚛" },
] as const;

function Shell() {
  const q = useQMuse();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("library");
  const n = q.mine.length, likedN = q.liked.length;
  return (
    <>
      <header className="top">
        <div className="brand"><span className="logo">Q</span><div><b>Q-Muse</b><small>Quantum music discovery</small></div></div>
        <nav className="tabs" aria-label="Sections">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}><span aria-hidden>{t.icon}</span><em>{t.label}</em></button>
          ))}
        </nav>
        <div className="mode" role="group" aria-label="Mode">
          <button className={q.mode === "normal" ? "on" : ""} onClick={() => q.setMode("normal")}>Normal</button>
          <button className={q.mode === "expert" ? "on" : ""} onClick={() => q.setMode("expert")}>Expert</button>
        </div>
      </header>
      <main className="page">
        <div className="summary"><span><b>{n}</b> songs</span><span><b>{likedN}</b> liked</span>
          <span className="muted">{q.mode === "expert" ? "Expert mode: feature selection, circuit depth, kernel & verification details" : "Normal mode: simple and guided"}</span></div>
        {tab === "library" && <Library />}
        {tab === "recs" && <Recommendations />}
        {tab === "listen" && <Insights />}
        {tab === "quantum" && <QuantumLab />}
      </main>
      <PlayerBar />
      {q.busy && <div className="busy"><div className="spin" />{q.busy}</div>}
      {q.toast && <div className={`toast ${q.toast.kind}`} role="status">{q.toast.text}</div>}
    </>
  );
}

export default function App() { return <QMuseProvider><Shell /></QMuseProvider>; }
