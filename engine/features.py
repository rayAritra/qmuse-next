"""Audio feature extraction with librosa (measured from the real waveform)."""
import numpy as np
import librosa

MAX_SECONDS = 90  # analyse the first 90 s to keep uploads fast


def extract(path: str) -> dict:
    y, sr = librosa.load(path, sr=22050, mono=True, duration=MAX_SECONDS)
    if y.size < sr // 2:
        raise ValueError("audio is too short to analyse (< 0.5 s)")
    full = float(librosa.get_duration(path=path))
    onset = librosa.onset.onset_strength(y=y, sr=sr)
    tempo, _ = librosa.beat.beat_track(onset_envelope=onset, sr=sr)
    mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
    vals = {
        "tempo": float(np.asarray(tempo).reshape(-1)[0]),
        "energy": float(np.mean(librosa.feature.rms(y=y))),
        "brightness": float(np.mean(librosa.feature.spectral_centroid(y=y, sr=sr))),
        "noisiness": float(np.mean(librosa.feature.zero_crossing_rate(y))),
        "timbre": float(np.mean(mfcc[0])),
        "rhythm": float(np.mean(onset)),
    }
    for k, v in vals.items():
        if not np.isfinite(v):
            raise ValueError(f"feature {k} is not finite")
    return {"features": vals, "duration": full, "analysed_seconds": float(y.size / sr)}
