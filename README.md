# Q-Muse — quantum music recommendations (Next.js + PennyLane)

Upload songs, mark the ones you like, and get recommendations ranked by a **quantum fidelity kernel** computed with
[PennyLane](https://pennylane.ai). Similarity is based on **audio features measured from the waveform** — never on titles or artists.

Ported from the Streamlit prototype (`Quantum-Machine-Learning-based-Music-Recomendation-System`) into a Next.js app.

## Run it

Requires Node 20+ and Python 3.10+ (x64).

```bash
npm install
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt     # Windows  (Linux/macOS: .venv/bin/pip …)
npm run dev        # http://localhost:3000
```

The API routes spawn `engine/cli.py` with `.venv` Python (override with `PYTHON_BIN`).
Docker: `docker build -t qmuse . && docker run -p 3000:3000 qmuse`.

> Windows on ARM: PennyLane needs `rustworkx`, which has no ARM64 wheel. Use an x64 Python.

## Using the app

| Tab | What it does |
|---|---|
| **Library** | Drop audio files (or load 8 synthetic examples), ♥ the songs you like, play them. Browse the 200-song dataset. |
| **Recommendations** | Runs the quantum circuits and lists the most similar songs you haven't liked, with the closest liked song as the reason. |
| **Listening** | Repeat counts, longest single listen, most total time, *longest listen among high-tempo / high-energy / … songs*, and a taste profile. |
| **Recommendations → Quantum vs classical** | Top lists from the quantum kernel, cosine similarity and the RBF kernel on identical features, with overlap and “differs” flags. |
| **Quantum circuit** | Circuit diagram (qubits, RY/RZ, CNOTs), input features → circuit → output states, similarity, feature matrix, limitations. |

**Normal / Expert mode** (top right): Normal is guided and simple. Expert adds feature selection (2–6 qubits), circuit layers (1–3),
raw feature values, per-feature match bars, **exact vs sampled-shots measurement (256–4096 shots)**, a **controlled comparison** (Precision/Recall/NDCG@10, diversity, coverage, runtimes, circuit depth — using a genre-sharing relevance proxy, so it needs dataset songs), a similarity heatmap switchable between quantum / cosine / RBF, the PennyLane circuit text and verification numbers. The pair explorer in the Quantum circuit tab shows all three similarity scores for any two songs.

## How it works

1. **Extract** (`engine/features.py`, librosa, first 90 s): tempo, energy (RMS), brightness (spectral centroid), noisiness (zero-crossing rate),
   timbre (MFCC 1), rhythmic drive (mean onset strength).
2. **Normalise**: min–max per feature across all songs in the run → values in [0, 1]. Uploaded songs are always in this feature matrix.
3. **Encode** (`engine/qcircuit.py`): one qubit per feature. Per layer: `RY(π/2·x)` and `RZ(π/4·x)` on each qubit, then a chain `CNOT(i, i+1)`.
   With 6 qubits and 1 layer: 12 rotations + 5 CNOTs. The same spec drives the simulation and the diagram.
4. **Kernel**: `k(a,b) = |⟨φ(b)|φ(a)⟩|²` — run U(a), then U(b)†, and read P(|0…0⟩). The full matrix uses statevector overlaps; the top results are
   re-checked with real compute–uncompute circuits (error ≈ 1e‑16 is shown in Expert mode).
5. **Rank**: each unliked song's score is the weighted mean kernel value to the taste songs (liked = 1, plus a bonus for heavy listening;
   with “use my listening habits” on, strongly replayed songs add a lighter signal and are not re-recommended).

## Dataset

`data/songs.csv` has 200 songs (title, singer, duration, genre, mood) but **no audio**. For the optional “My songs + dataset” scope their six
descriptors are *estimated* from genre keywords and mood (deterministic, `lib/catalog.ts`) and are flagged “estimated” in the UI.

## Limitations

- Six summary audio statistics can't capture melody, lyrics, language or raga structure.
- Dataset features are estimates from genre/mood, not measurements; example clips (“Raga of Revenge style”) are synthetic, not the real song.
- The quantum circuit runs on PennyLane's exact classical simulator (`default.qubit`): no hardware, no noise, no speed-up. A classical kernel would rank similarly.
- Min–max scaling depends on the songs in the run. m4a/aac need ffmpeg on the server.
- Listening stats and likes live in the browser's localStorage; audio is not persisted — re-upload songs after a reload to play them.

Regenerate the example clips with `python scripts/make_examples.py`.

## Deploy (Vercel site + hosted engine)

Vercel can't run the Python engine, so deploy two pieces:

1. **Engine** → Render (free), using `render.yaml` / `Dockerfile.engine`. Gives you `https://<name>.onrender.com`.
2. **Site** → Vercel, with env var `NEXT_PUBLIC_ENGINE_URL` set to the engine URL. The browser talks to the engine directly (avoids Vercel's 4.5 MB request limit for uploads).
3. Set the engine's `ALLOWED_ORIGINS` to your Vercel URL.

Free Render instances sleep after ~15 min idle; the first request then takes ~30–60 s (the site pings `/health` on load to wake it).
