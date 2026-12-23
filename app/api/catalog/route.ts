import { loadCatalog } from "@/lib/catalog";

export const runtime = "nodejs";
export function GET() {
  return Response.json({ songs: loadCatalog() });
}
