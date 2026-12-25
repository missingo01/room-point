import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(isGitHubPages
    ? {
        output: "export",
        basePath: "/room-point",
        trailingSlash: true,
        images: { unoptimized: true },
        experimental: { turbopackFileSystemCacheForBuild: false },
      }
    : {}),
};

export default nextConfig;
