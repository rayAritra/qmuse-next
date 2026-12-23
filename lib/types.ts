export const FEATURES = [
  { key: "tempo", label: "Tempo", unit: "BPM", plain: "How fast the beat is", digits: 0 },
  { key: "energy", label: "Energy", unit: "RMS", plain: "How loud and full it sounds", digits: 3 },
  { key: "brightness", label: "Brightness", unit: "Hz", plain: "How sharp / treble-heavy it sounds", digits: 0 },
  { key: "noisiness", label: "Noisiness", unit: "ZCR", plain: "How rough or percussive the texture is", digits: 3 },
  { key: "timbre", label: "Timbre", unit: "MFCC1", plain: "Overall tonal colour", digits: 1 },
  { key: "rhythm", label: "Rhythmic drive", unit: "onset", plain: "How strongly the beat hits", digits: 2 },
] as const;

export type FeatureKey = (typeof FEATURES)[number]["key"];
export type FeatureVector = Record<FeatureKey, number>;
export const FEATURE_KEYS = FEATURES.map((f) => f.key) as FeatureKey[];

export type Song = {
  id: string;
  title: string;
  artist?: string;
  source: "upload" | "example" | "catalog";
  features: FeatureVector;
  duration: number; // seconds
  genre?: string;
  mood?: string;
  /** true = descriptors estimated from genre/mood, not measured from audio */
  estimated: boolean;
};

export type MethodKey = "quantum" | "cosine" | "rbf";
export const METHODS: { key: MethodKey; label: string }[] = [
  { key: "quantum", label: "Quantum fidelity" }, { key: "cosine", label: "Cosine" }, { key: "rbf", label: "RBF" },
];

export type GateSpec = { gate: "RY" | "RZ" | "CNOT"; wires: number[]; feature?: number; factor?: number; layer: number };

export type Recommendation = {
  id: string;
  rank: number;
  score: number;
  cosine: number;
  closest: { id: string; similarity: number };
  match: Record<string, number>;
};

export type QuantumResult = {
  features: { key: FeatureKey; label: string; unit: string }[];
  norm: { min: number[]; max: number[] };
  normalized: Record<string, number[]>;
  top_states: Record<string, { bits: string; p: number }[]>;
  kernel: { ids: string[]; matrix: number[][] | null; cosine: number[][] | null; rbf: number[][] | null };
  methods: Record<MethodKey, { id: string; score: number }[]>;
  evaluation: null | { k: number; relevant: number; proxy: string; rows: { method: MethodKey; precision: number; recall: number; ndcg: number; diversity: number }[] };
  timing: { quantum_seconds: number; cosine_seconds: number; rbf_seconds: number; circuit_depth: number; shots: string | number; coverage: number; shot_error: number | null };
  ranking: Recommendation[];
  circuit: {
    qubits: number; layers: number; cnots: number; rotations: number; gates: number;
    spec: GateSpec[]; text: string; encoding_circuits: number; verification_circuits: number;
    pairs_scored: number; hilbert_dim: number; depth: number;
  };
  check: { a: string; b: string; circuit: number; statevector: number }[];
  max_check_error: number;
  backend: string;
  seconds: number;
};
