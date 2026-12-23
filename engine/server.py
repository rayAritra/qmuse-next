"""HTTP wrapper around the PennyLane/librosa engine, for hosting separately from the Next.js site.

    uvicorn server:app --host 0.0.0.0 --port 8000       (run from the engine/ directory)

Env: ALLOWED_ORIGINS  comma-separated origins allowed by CORS (default "*")
"""
import asyncio, os, re, shutil, tempfile

from fastapi import FastAPI, File, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

import cli

MAX_FILES, MAX_BYTES, EXT = 15, 40 * 1024 * 1024, re.compile(r"\.(mp3|wav|flac|ogg|m4a|aac)$", re.I)
origins = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "*").split(",") if o.strip()]

app = FastAPI(title="Q-Muse engine")
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["*"])
gate = asyncio.Semaphore(2)  # small instances: limit concurrent heavy jobs


def err(msg: str, status: int = 400):
    return JSONResponse({"error": msg}, status_code=status)


@app.get("/health")
def health():
    import pennylane, librosa
    return {"ok": True, "pennylane": pennylane.__version__, "librosa": librosa.__version__}


@app.post("/analyze")
async def analyze(files: list[UploadFile] = File(...)):
    if not files:
        return err("No audio files received.")
    if len(files) > MAX_FILES:
        return err(f"Upload at most {MAX_FILES} songs at a time.")
    tmp = tempfile.mkdtemp(prefix="qmuse-")
    try:
        items, rejected = [], {}
        for i, f in enumerate(files):
            name = f.filename or ""
            if not EXT.search(name):
                rejected[str(i)] = "Unsupported file type (use mp3, wav, flac, ogg, m4a)"; continue
            path, size = os.path.join(tmp, f"{i}{os.path.splitext(name)[1].lower()}"), 0
            with open(path, "wb") as out:
                while chunk := await f.read(1 << 20):
                    size += len(chunk)
                    if size > MAX_BYTES:
                        break
                    out.write(chunk)
            if size > MAX_BYTES:
                rejected[str(i)] = "File larger than 40 MB"
            else:
                items.append({"id": str(i), "path": path})
        async with gate:
            res = await run_in_threadpool(cli.cmd_analyze, {"files": items}) if items else {"results": []}
        by_id = {r["id"]: r for r in res["results"]}
        out = []
        for i, f in enumerate(files):
            r = by_id.get(str(i)) or {"id": str(i), "ok": False, "error": rejected.get(str(i), "No result")}
            out.append({"name": f.filename, **r})
        return {"results": out}
    except Exception as e:  # noqa
        return err(str(e), 500)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


@app.post("/recommend")
async def recommend(request: Request):
    try:
        b = await request.json()
        songs = b.get("songs")
        if not isinstance(songs, list) or not 2 <= len(songs) <= 400:
            return err("Provide between 2 and 400 songs.")
        if not b.get("liked"):
            return err("Like at least one song first.")
        b["layers"] = min(3, max(1, int(b.get("layers") or 1)))
        b["shots"] = min(8192, max(64, int(b["shots"]))) if b.get("shots") else None
        async with gate:
            res = await run_in_threadpool(cli.cmd_recommend, b)
        return {"ok": True, **res}
    except (ValueError, KeyError, TypeError) as e:
        return err(f"Invalid request: {e}")
    except Exception as e:  # noqa
        return err(str(e), 500)
