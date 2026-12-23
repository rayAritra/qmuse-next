"use client";
import type { ReactNode } from "react";

export const Card = ({ children, className = "", title, hint, right }: { children: ReactNode; className?: string; title?: string; hint?: string; right?: ReactNode }) => (
  <section className={`card ${className}`}>
    {(title || right) && (
      <header className="card-h">
        <div><h3>{title}</h3>{hint && <p className="muted">{hint}</p>}</div>{right}
      </header>
    )}
    {children}
  </section>
);

export const Bar = ({ value, color = "var(--violet)" }: { value: number; color?: string }) => (
  <span className="bar"><i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} /></span>
);

export const Empty = ({ icon, title, text, action }: { icon: string; title: string; text: string; action?: ReactNode }) => (
  <div className="empty"><div className="empty-i">{icon}</div><h4>{title}</h4><p className="muted">{text}</p>{action}</div>
);

export const Heart = ({ on, onClick }: { on: boolean; onClick: () => void }) => (
  <button className={`heart ${on ? "on" : ""}`} onClick={onClick} aria-pressed={on} aria-label={on ? "Unlike" : "Like"} title={on ? "Liked" : "Mark as liked"}>
    <svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>
  </button>
);
