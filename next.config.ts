import type { NextConfig } from "next";

// Static export: deploys to Cloudflare Pages (or any static host) with zero server cost.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
};

export default nextConfig;
