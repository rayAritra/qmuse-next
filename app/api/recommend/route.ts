import { runEngine } from "@/lib/python";
import { FEATURE_KEYS } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const songs = b.songs;
    if (!Array.isArray(songs) || songs.length < 2 || songs.length > 400) return Response.json({ error: "Provide between 2 and 400 songs." }, { status: 400 });
    for (const s of songs)
      if (!s.id || !FEATURE_KEYS.every((k) => Number.isFinite(s.features?.[k]))) return Response.json({ error: "Every song needs finite audio features." }, { status: 400 });
    if (!Array.isArray(b.liked) || !b.liked.length) return Response.json({ error: "Like at least one song first." }, { status: 400 });
    const features = (b.features as string[]).filter((k) => (FEATURE_KEYS as string[]).includes(k));
    const res = await runEngine("recommend", { ...b, features, layers: Math.min(3, Math.max(1, Number(b.layers) || 1)), shots: b.shots ? Math.min(8192, Math.max(64, Number(b.shots) || 1024)) : null });
    return Response.json(res);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
