import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  ...(process.env.STUDENT_TEST_DB === "local-spec008" && {
    distDir: ".next/student-test",
    devIndicators: false,
  }),
  productionBrowserSourceMaps: true,
  serverExternalPackages: ["bullmq", "ioredis"],
  /* config options here */
  turbopack: {},
  allowedDevOrigins: [
    "test.jahatedu.ir",
    "*.jahatedu.ir",
    "localhost:3000",
    "127.0.0.1:3000",
    "65.109.218.128:3000"
  ],
  typescript: {
    ignoreBuildErrors: false,
  },
  staticPageGenerationTimeout: 180,
  experimental: {
    cpus: 1,
    workerThreads: false,
  },
  reactStrictMode: true,
  webpack: (config, { dev }) => {
    const path = require("path");
    config.resolve.alias = {
      ...config.resolve.alias,
      "lexical": path.resolve("./node_modules/lexical"),
      "@lexical/selection": path.resolve("./node_modules/@lexical/selection"),
      "@lexical/utils": path.resolve("./node_modules/@lexical/utils"),
    };
    config.ignoreWarnings = [
      ...(config.ignoreWarnings || []),
      {
        module: /bullmq/,
        message: /Critical dependency: the request of a dependency is an expression/,
      },
    ];
    return config;
  },
  images: {
    dangerouslyAllowLocalIP: true,
    remotePatterns: (() => {
      const patterns: Array<{
        protocol?: "http" | "https";
        hostname: string;
        port?: string;
        pathname?: string;
        search?: string;
      }> = [
        {
          hostname: "jahatedu.ir",
        },
        {
          hostname: "*.jahatedu.ir",
        },
        {
          hostname: "localhost",
        },
        {
          hostname: "127.0.0.1",
        },
        {
          protocol: "https",
          hostname: "*.blob.vercel-storage.com",
        },
        {
          protocol: "https",
          hostname: "*avatar.vercel.sh",
        },
        {
          protocol: "https",
          hostname: "placehold.co",
        },
        {
          protocol: "https",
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
            protocol: url.protocol.replace(':', '') as 'http' | 'https',
            hostname: url.hostname,
            port: url.port || undefined,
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
            protocol: url.protocol.replace(':', '') as 'http' | 'https',
            hostname: url.hostname,
            port: url.port || undefined,
          });
        } catch (e) {
          console.warn("Invalid S3_PUBLIC_URL for remotePatterns:", s3PublicUrl);
        }
      }

      return patterns;
    })(),
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/notifications",
        destination: "/api/notifications",
      },
      {
        source: "/api/v1/notifications/:path*",
        destination: "/api/notifications/:path*",
      },
    ];
  },
};

export default nextConfig;
