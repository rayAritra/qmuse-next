/** Where the quantum engine lives. Unset → the site's own /api routes (local dev / Docker). */
export const ENGINE = (process.env.NEXT_PUBLIC_ENGINE_URL ?? "").replace(/\/$/, "");
export const engineUrl = (path: "analyze" | "recommend") => (ENGINE ? `${ENGINE}/${path}` : `/api/${path}`);
export const warmEngine = () => { if (ENGINE) fetch(`${ENGINE}/health`).catch(() => {}); }; // wakes a sleeping free-tier host
export const friendlyError = (e: unknown) => {
  const m = (e as Error).message;
  return m === "Failed to fetch" ? "Could not reach the quantum engine — if it was asleep, wait ~30 s and try again." : m;
};
