import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  turbopack: {},
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        ignored: ["**/*"],
      };
    }
    const path = require("path");
    config.resolve.alias = {
      ...config.resolve.alias,
      "lexical": path.resolve("./node_modules/lexical"),
      "@lexical/selection": path.resolve("./node_modules/@lexical/selection"),
      "@lexical/utils": path.resolve("./node_modules/@lexical/utils"),
    };
    return config;
  },
  images: {
    remotePatterns: (() => {
      const patterns = [
        {
          protocol: "https" as const,
          hostname: "*.blob.vercel-storage.com",
        },
        {
          protocol: "https" as const,
          hostname: "*avatar.vercel.sh",
        },
        {
          protocol: "https" as const,
          hostname: "placehold.co",
        },
        {
          protocol: "https" as const,
          hostname: "cdn.zarinpal.com",
        },
      ];

      const s3Endpoint = process.env.S3_ENDPOINT;
      const s3PublicUrl = process.env.S3_PUBLIC_URL || process.env.NEXT_PUBLIC_S3_PUBLIC_URL;

      if (s3Endpoint) {
        try {
          const formatted = s3Endpoint.startsWith('http') ? s3Endpoint : `https://${s3Endpoint}`;
          const url = new URL(formatted);
          patterns.push({
            protocol: url.protocol.replace(':', '') as 'https',
            hostname: url.hostname,
          });
        } catch (e) {
          console.warn("Invalid S3_ENDPOINT for remotePatterns:", s3Endpoint);
        }
      }

      if (s3PublicUrl) {
        try {
          const formatted = s3PublicUrl.startsWith('http') ? s3PublicUrl : `https://${s3PublicUrl}`;
          const url = new URL(formatted);
          patterns.push({
            protocol: url.protocol.replace(':', '') as 'https',
            hostname: url.hostname,
          });
        } catch (e) {
          console.warn("Invalid S3_PUBLIC_URL for remotePatterns:", s3PublicUrl);
        }
      }

      return patterns;
    })(),
  },
};

export default nextConfig;
