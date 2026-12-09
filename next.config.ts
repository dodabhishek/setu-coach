import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep dev output separate so a concurrent production build cannot corrupt
  // the chunks served by `next dev`.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  poweredByHeader: false,
  reactStrictMode: true,
  typedRoutes: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
