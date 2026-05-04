import type { NextConfig } from "next";

const isGithubPages = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  output: "export",
  ...(isGithubPages ? { basePath: "/life-app" } : {}),
};

export default nextConfig;
