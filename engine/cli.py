import json, sys, time
import numpy as np

import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qcircuit import FidelityKernel, KEYS, FEATURES, build_spec


def cmd_analyze(req):
    from features import extract
    out = []
    for item in req["files"]:
        try:
            out.append({"id": item["id"], "ok": True, **extract(item["path"])})
        except Exception as e:  # noqa
            out.append({"id": item["id"], "ok": False, "error": str(e)})
    return {"results": out}


def minmax(M):
    lo, hi = M.min(0), M.max(0)
    span = np.where(hi - lo < 1e-12, 1.0, hi - lo)
    Z = (M - lo) / span
    Z[:, (hi - lo) < 1e-12] = 0.5  # constant feature carries no information
    return Z, lo, hi


def cmd_recommend(req):
    t0 = time.perf_counter()
    songs = req["songs"]
    feats = [k for k in KEYS if k in req["features"]]
    n, layers = len(feats), int(req.get("layers", 1))
    if n < 2 or n > 6:
        raise ValueError("choose between 2 and 6 features")
    if len(songs) < 2:
        raise ValueError("need at least 2 songs")
    X = np.array([[s["features"][k] for k in feats] for s in songs], float)
    if not np.isfinite(X).all():
        raise ValueError("non-finite feature value")
    Z, lo, hi = minmax(X)

    kern = FidelityKernel(n, layers)
    states = kern.encode(Z)
    K = kern.matrix(states)

    # cosine baseline on the same normalised features
    nz = np.linalg.norm(Z, axis=1, keepdims=True); nz[nz == 0] = 1
    C = (Z / nz) @ (Z / nz).T

    weights = {w["id"]: float(w["weight"]) for w in req["taste"]}
    liked = set(req["liked"])
    ids = [s["id"] for s in songs]
    idx = {i: k for k, i in enumerate(ids)}
    taste = [(idx[i], w) for i, w in weights.items() if i in idx and w > 0]
    if not taste:
        raise ValueError("mark at least one song as liked")

    ranked = []
    for j, s in enumerate(songs):
        if s["id"] in liked or not s.get("candidate", True):
            continue
        num = sum(w * K[j, i] for i, w in taste)
        den = sum(w for _, w in taste)
        best = max(taste, key=lambda t: K[j, t[0]])
        ranked.append({
            "id": s["id"], "score": float(num / den), "cosine": float(sum(w * C[j, i] for i, w in taste) / den),
            "closest": {"id": ids[best[0]], "similarity": float(K[j, best[0]])},
            "match": {f: float(1 - abs(Z[j, k] - sum(w * Z[i, k] for i, w in taste) / den)) for k, f in enumerate(feats)},
        })
    ranked.sort(key=lambda r: -r["score"])
    for r, rank in zip(ranked, range(1, len(ranked) + 1)):
        r["rank"] = rank

    # verify with real compute-uncompute circuits for the top results
    check = []
    for r in ranked[:5]:
        j = idx[r["id"]]; i = idx[r["closest"]["id"]]
        circ = kern.pair(Z[j], Z[i])
        check.append({"a": r["id"], "b": r["closest"]["id"], "circuit": circ, "statevector": float(K[j, i])})

    spec = kern.spec
    cn = sum(o["gate"] == "CNOT" for o in spec)
    return {
        "features": [{"key": k, **dict(zip(("label", "unit"), FEATURES[KEYS.index(k)][1:]))} for k in feats],
        "norm": {"min": lo.tolist(), "max": hi.tolist()},
        "normalized": {s["id"]: Z[k].tolist() for k, s in enumerate(songs)},
        "top_states": {s["id"]: [{"bits": format(int(b), f"0{n}b"), "p": round(float(abs(states[k][b]) ** 2), 5)}
                                 for b in np.argsort(-np.abs(states[k]) ** 2)[:4]] for k, s in enumerate(songs)},
        "kernel": {"ids": ids, "matrix": np.round(K, 4).tolist() if len(songs) <= 220 else None},
        "ranking": ranked,
        "circuit": {
            "qubits": n, "layers": layers, "cnots": cn, "rotations": len(spec) - cn, "gates": len(spec),
            "spec": spec, "text": kern.draw(),
            "encoding_circuits": len(songs), "verification_circuits": len(check),
            "pairs_scored": len(ranked) * len(taste), "hilbert_dim": 2 ** n,
        },
        "check": check,
        "max_check_error": max([abs(c["circuit"] - c["statevector"]) for c in check] or [0.0]),
        "backend": "PennyLane default.qubit (exact classical simulation, no shot noise, no hardware noise)",
        "seconds": round(time.perf_counter() - t0, 3),
    }


if __name__ == "__main__":
    req = json.load(sys.stdin)
    try:
        res = {"analyze": cmd_analyze, "recommend": cmd_recommend}[sys.argv[1]](req)
        print(json.dumps({"ok": True, **res}))
    except Exception as e:  # noqa
        print(json.dumps({"ok": False, "error": str(e)}))
        sys.exit(0)
