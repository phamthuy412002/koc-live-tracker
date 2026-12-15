import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page shows live data at request time (connection() in requireMember), so no Cache Components.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
