import type { NextConfig } from "next";

const isGitHubPagesBuild = process.env.GITHUB_PAGES_BUILD === "true";

const nextConfig: NextConfig = isGitHubPagesBuild
  ? {
      // GitHub Pages only serves static files. vinext writes this export to
      // dist/client, which is uploaded by the Pages workflow.
      output: "export",
      trailingSlash: true,
      images: { unoptimized: true },
    }
  : {};

export default nextConfig;
