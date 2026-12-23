import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { runEngine } from "@/lib/python";

export const runtime = "nodejs";
const MAX_FILES = 15, MAX_BYTES = 40 * 1024 * 1024, EXT = /\.(mp3|wav|flac|ogg|m4a|aac)$/i;

export async function POST(req: Request) {
  const dir = await mkdtemp(path.join(tmpdir(), "qmuse-"));
  try {
    const form = await req.formData();
    const files = form.getAll("files").filter((f): f is File => f instanceof File);
    if (!files.length) return Response.json({ error: "No audio files received." }, { status: 400 });
    if (files.length > MAX_FILES) return Response.json({ error: `Upload at most ${MAX_FILES} songs at a time.` }, { status: 400 });
    const items: { id: string; path: string }[] = [];
    const rejected: { id: string; ok: false; error: string }[] = [];
    for (const [i, f] of files.entries()) {
      const id = `${i}`;
      if (!EXT.test(f.name)) rejected.push({ id, ok: false, error: "Unsupported file type (use mp3, wav, flac, ogg, m4a)" });
      else if (f.size > MAX_BYTES) rejected.push({ id, ok: false, error: "File larger than 40 MB" });
      else { const p = path.join(dir, `${i}${path.extname(f.name).toLowerCase()}`); await writeFile(p, Buffer.from(await f.arrayBuffer())); items.push({ id, path: p }); }
    }
    const res = items.length ? await runEngine<{ results: { id: string; ok: boolean }[] }>("analyze", { files: items }) : { results: [] };
    const byId = new Map([...res.results, ...rejected].map((r) => [r.id, r]));
    return Response.json({ results: files.map((f, i) => ({ name: f.name, ...(byId.get(`${i}`) ?? { ok: false, error: "No result" }) })) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
