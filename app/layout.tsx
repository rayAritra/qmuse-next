import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Q-Muse — Quantum music recommendations",
  description: "Upload songs, mark your favourites and get recommendations from a PennyLane quantum fidelity kernel built on real audio features.",
};
export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en"><body>{children}</body></html>
  );
}
