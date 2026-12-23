import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // standalone is for the Docker image; Vercel builds its own output
  output: process.env.VERCEL ? undefined : "standalone",
  // make sure the dataset CSV is bundled with the catalogue function on Vercel
  outputFileTracingIncludes: { "/api/catalog": ["./data/**"] },
};

export default nextConfig;
