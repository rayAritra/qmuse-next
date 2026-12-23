"""Ranking metrics and classical baselines (ported from the original Streamlit project)."""
import numpy as np


def cosine_matrix(Z):
    n = np.linalg.norm(Z, axis=1, keepdims=True); n[n == 0] = 1
    U = Z / n
    return U @ U.T


def rbf_matrix(Z, gamma=1.0):
    sq = ((Z[:, None, :] - Z[None, :, :]) ** 2).sum(-1)
    return np.exp(-gamma * sq)


def precision_at_k(rec, rel, k):
    return sum(i in rel for i in rec[:k]) / max(k, 1)


def recall_at_k(rec, rel, k):
    return sum(i in rel for i in rec[:k]) / len(rel) if rel else 0.0


def ndcg_at_k(rec, rel, k):
    dcg = sum(1 / np.log2(r + 2) for r, i in enumerate(rec[:k]) if i in rel)
    idcg = sum(1 / np.log2(r + 2) for r in range(min(len(rel), k)))
    return float(dcg / idcg) if idcg else 0.0


def intra_list_diversity(rec, Z):
    if len(rec) < 2:
        return 0.0
    U = Z[rec] / np.maximum(np.linalg.norm(Z[rec], axis=1, keepdims=True), 1e-12)
    d = [1 - float(U[a] @ U[b]) for a in range(len(U)) for b in range(a)]
    return float(np.mean(d))


def coverage(rankings, size):
    return len({i for r in rankings for i in r}) / max(size, 1)
