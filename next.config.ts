import type { NextConfig } from "next";

// GitHub Pages hosts this project under /room-point. Keep local development
// and future Vercel deployment on the normal root path.
const isGitHubPages = process.env.GITHUB_ACTIONS === "true";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(isGitHubPages
    ? {
        output: "export",
        basePath: "/room-point",
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
