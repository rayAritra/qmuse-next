import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

function pythonBin() {
  if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;
  const venv = path.join(process.cwd(), ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  return existsSync(venv) ? venv : process.platform === "win32" ? "python" : "python3";
}

export function runEngine<T>(command: "analyze" | "recommend", payload: unknown, timeoutMs = 120_000): Promise<T> {
  if (process.env.VERCEL && !process.env.PYTHON_BIN)
    return Promise.reject(new Error("Quantum engine not configured: set NEXT_PUBLIC_ENGINE_URL to your hosted engine."));
  return new Promise((resolve, reject) => {
    const child = spawn(pythonBin(), [path.join(process.cwd(), "engine", "cli.py"), command], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    let out = "", err = "";
    const timer = setTimeout(() => { child.kill(); reject(new Error("Quantum engine timed out")); }, timeoutMs);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => { clearTimeout(timer); reject(new Error(`Cannot start Python engine: ${e.message}`)); });
    child.on("close", () => {
      clearTimeout(timer);
      try {
        const res = JSON.parse(out.trim().split("\n").pop() ?? "");
        if (res.ok === false) reject(new Error(res.error)); else resolve(res as T);
      } catch {
        reject(new Error(`Engine failed: ${(err || out).slice(-400)}`));
      }
    });
    child.stdin.end(JSON.stringify(payload));
  });
}
