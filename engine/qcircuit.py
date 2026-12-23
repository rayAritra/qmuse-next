"""Quantum feature map + fidelity kernel (PennyLane, default.qubit simulator).

ONE circuit definition (`build_spec`) drives both the simulation and the diagram
shown in the UI, so what you see is exactly what runs.

Encoding of one song (n features -> n qubits, one qubit per feature, x in [0,1]):
    layer, repeated `layers` times:
      1. RY(pi/2*x_i)   on qubit i    -> the feature sets how far the qubit is tilted (0 to 90 degrees)
      2. RZ(pi/4*x_i) on qubit i    -> the feature also sets the qubit's phase
      3. CNOT(i, i+1) for i=0..n-2  -> chain of CNOTs entangles neighbouring features
Similarity of songs a, b is the fidelity kernel
      k(a, b) = |<phi(b)|phi(a)>|^2 = P(all qubits read 0) of  U(a) then U(b)^dagger
"""
import numpy as np
import pennylane as qml

FEATURES = [
    ("tempo", "Tempo", "beats per minute"),
    ("energy", "Energy", "average loudness (RMS)"),
    ("brightness", "Brightness", "spectral centroid, Hz"),
    ("noisiness", "Noisiness", "zero-crossing rate"),
    ("timbre", "Timbre", "first MFCC coefficient"),
    ("rhythm", "Rhythmic drive", "mean onset strength"),
]
KEYS = [f[0] for f in FEATURES]


def build_spec(n: int, layers: int = 1) -> list[dict]:
    ops = []
    for layer in range(layers):
        for q in range(n):
            ops.append({"gate": "RY", "wires": [q], "feature": q, "factor": 0.5, "layer": layer})
        for q in range(n):
            ops.append({"gate": "RZ", "wires": [q], "feature": q, "factor": 0.25, "layer": layer})
        for q in range(n - 1):
            ops.append({"gate": "CNOT", "wires": [q, q + 1], "layer": layer})
    return ops


def apply_spec(spec, x):
    for op in spec:
        if op["gate"] == "RY":
            qml.RY(np.pi * op["factor"] * x[op["feature"]], wires=op["wires"][0])
        elif op["gate"] == "RZ":
            qml.RZ(np.pi * op["factor"] * x[op["feature"]], wires=op["wires"][0])
        else:
            qml.CNOT(wires=op["wires"])


class FidelityKernel:
    def __init__(self, n_qubits: int, layers: int = 1, shots: int | None = None):
        self.n, self.layers = n_qubits, layers
        self.spec = build_spec(n_qubits, layers)
        self.dev = qml.device("default.qubit", wires=n_qubits)
        spec = self.spec

        @qml.qnode(self.dev)
        def _state(x):
            apply_spec(spec, x)
            return qml.state()

        @qml.qnode(self.dev)
        def _overlap(a, b):
            apply_spec(spec, a)
            qml.adjoint(apply_spec)(spec, b)
            return qml.probs(wires=range(n_qubits))

        self._state, self._overlap = _state, _overlap
        self.shots = shots
        if shots:  # sampled (hardware-like) estimate of the same fidelity
            dev_s = qml.device("default.qubit", wires=n_qubits, shots=shots)

            @qml.qnode(dev_s)
            def _overlap_s(a, b):
                apply_spec(spec, a)
                qml.adjoint(apply_spec)(spec, b)
                return qml.probs(wires=range(n_qubits))
            self._overlap_s = _overlap_s
        self.circuits_run = 0

    def encode(self, X):
        """Statevector of every song (one encoding circuit per song)."""
        self.circuits_run += len(X)
        return np.array([np.asarray(self._state(np.asarray(x, float))) for x in X])

    def matrix(self, states):
        return np.abs(states.conj() @ states.T) ** 2

    def pair(self, a, b, sampled=False):
        """Fidelity measured the way hardware would: run U(a), then U(b)^dagger."""
        self.circuits_run += 1
        f = self._overlap_s if (sampled and self.shots) else self._overlap
        return float(f(np.asarray(a, float), np.asarray(b, float))[0])

    @property
    def depth(self):
        # RY, RZ run in parallel on all wires (2 columns); the CNOT chain is sequential (n-1 columns)
        return self.layers * (2 + max(self.n - 1, 0))

    def draw(self, x=None):
        x = np.full(self.n, 0.5) if x is None else np.asarray(x, float)
        return qml.draw(self._state, decimals=2)(x)
