import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  cacheComponents: false,
  partialPrefetching: false,
};

export default nextConfig;
