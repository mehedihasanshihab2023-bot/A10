import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mongoose", "mongodb-memory-server", "bcryptjs"],
  images: { unoptimized: true },
  experimental: {
    // keep mongoose models cached across dev hot reloads
  },
};

export default nextConfig;
