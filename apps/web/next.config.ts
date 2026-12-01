import type { NextConfig } from "next";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  basePath: basePath || undefined,
  transpilePackages: ["@studye/contracts"],
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js"],
      ".jsx": [".tsx", ".jsx"],
    };
    return config;
  },
  async headers() {
    return [
      {
        source: "/embed/:path*",
        headers: [
          // Allow VahizTech host to embed StudyE safely via iframe
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self' http://localhost:* https://*.vahiztech.com https://vahiztech.com;",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
