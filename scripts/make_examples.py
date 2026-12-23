"""Generate illustrative synthetic example clips (NOT the real songs) into public/examples."""
import json, os
import numpy as np
from scipy.io import wavfile

SR, DUR = 22050, 14
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "examples")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)
t = np.arange(SR * DUR) / SR


def env(n, a=0.002, d=0.12):
    x = np.arange(n) / SR
    return np.minimum(x / a, 1) * np.exp(-x / d)


def place(buf, sig, at):
    i = int(at * SR); j = min(len(buf), i + len(sig))
    if i < len(buf): buf[i:j] += sig[: j - i]


def kick(g=1.0):
    n = int(0.25 * SR); x = np.arange(n) / SR
    return g * np.sin(2 * np.pi * (50 + 110 * np.exp(-x * 30)) * x) * np.exp(-x * 14)


def snare(g=0.6):
    n = int(0.18 * SR); return g * rng.standard_normal(n) * env(n, 0.001, 0.05)


def hat(g=0.25):
    n = int(0.05 * SR); h = rng.standard_normal(n); h = np.diff(h, prepend=0); return g * h * env(n, 0.001, 0.015)


def note(f, d, wave="saw", g=0.3, decay=0.4):
    n = int(d * SR); x = np.arange(n) / SR
    if wave == "saw": s = 2 * ((f * x) % 1) - 1
    elif wave == "square": s = np.sign(np.sin(2 * np.pi * f * x))
    else: s = np.sin(2 * np.pi * f * x) + 0.3 * np.sin(4 * np.pi * f * x)
    return g * s * env(n, 0.005, decay)


def track(bpm, scale, root, drums, lead_wave, lead_g, bass_g, density, hats, drive=1.0):
    buf = np.zeros(len(t)); beat = 60 / bpm; steps = int(DUR / beat * 2)
    for s in range(steps):
        at = s * beat / 2; b = s % 8
        if drums:
            if b in (0, 4) or (drums > 1 and b in (3, 6)): place(buf, kick(drive), at)
            if b in (2, 6): place(buf, snare(0.6 * drive), at)
        if hats and s % hats == 0: place(buf, hat(0.25 * drive), at)
        if s % 2 == 0: place(buf, note(root / 2 * 2 ** (scale[(s // 2) % 3] / 12), beat, "saw", bass_g, 0.5), at)
        if rng.random() < density:
            f = root * 2 ** (scale[rng.integers(len(scale))] / 12) * (2 if rng.random() < .3 else 1)
            place(buf, note(f, beat * 1.5, lead_wave, lead_g, 0.35), at)
    buf = np.tanh(buf * (1 + 1.5 * (drive - 0.5))) if drive > 0.7 else buf
    return buf / (np.max(np.abs(buf)) + 1e-9) * 0.8

PHRYG, MINOR, MAJOR, PENT = [0, 1, 4, 5, 7, 8, 10], [0, 2, 3, 5, 7, 8, 10], [0, 2, 4, 5, 7, 9, 11], [0, 2, 4, 7, 9]
TRACKS = [
 ("raga_of_revenge_style_1", "Illustrative: Revenge Theme (dark, fast, heavy)", 140, PHRYG, 146.8, 2, "saw", .35, .35, .7, 2, 1.0),
 ("raga_of_revenge_style_2", "Illustrative: Vengeance Drive (dark, fast)", 136, PHRYG, 130.8, 2, "square", .30, .38, .7, 2, 1.0),
 ("battle_drums", "Illustrative: Battle Drums (aggressive, percussive)", 150, PHRYG, 110.0, 2, "saw", .15, .40, .4, 1, 1.0),
 ("playful_pop", "Illustrative: Playful Pop (bright, mid tempo)", 112, MAJOR, 392.0, 1, "sine", .30, .12, .8, 2, .55),
 ("dance_floor", "Illustrative: Dance Floor Anthem (bright, 4-on-floor)", 128, MINOR, 349.2, 1, "square", .22, .20, .7, 1, .6),
 ("midnight_ghazal", "Illustrative: Midnight Ghazal (slow, soft)", 76, PENT, 246.9, 0, "sine", .35, .10, .5, 0, .3),
 ("monsoon_melody", "Illustrative: Monsoon Melody (slow, mellow)", 84, PENT, 220.0, 0, "sine", .35, .10, .55, 0, .3),
 ("lofi_rain", "Illustrative: Lo-fi Rain (calm, low energy)", 70, MINOR, 196.0, 1, "sine", .25, .12, .4, 4, .25),
]
manifest = []
for slug, title, bpm, sc, root, dr, wave, lg, bg, dens, hats, drive in TRACKS:
    y = track(bpm, sc, root, dr, wave, lg, bg, dens, hats, drive)
    wavfile.write(os.path.join(OUT, slug + ".wav"), SR, (y * 32767).astype(np.int16))
    manifest.append({"file": slug + ".wav", "title": title})
json.dump(manifest, open(os.path.join(OUT, "manifest.json"), "w"), indent=1)
print("wrote", len(manifest))
