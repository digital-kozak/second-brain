import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Note: output: 'export' removed - required for API routes and dynamic rendering
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
