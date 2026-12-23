import type { NextConfig } from "next";

// Fully static output: every route is prerendered in both languages and can be
// hosted on any CDN. Nothing here needs a Node server.
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true }, // photography is pre-sized WebP, see studio/publish.py
  reactStrictMode: true,
  transpilePackages: ["three"],
  devIndicators: false,
  agentRules: false,
  experimental: { globalNotFound: true },
};
export default config;
