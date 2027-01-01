import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  devIndicators: false,
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "syncnote-live.vercel.app" }],
        destination: "https://syncnote.click/:path*",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        // Firebase Auth helpers must stay on the app host. A browser redirect
        // would change the address bar and break the sign-in handshake.
        source: "/__/auth/:path*",
        destination: "https://syncnote-c4ae5.firebaseapp.com/__/auth/:path*",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
    ];
  },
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
