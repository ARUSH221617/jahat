module.exports = {
  apps: [
    {
      name: "jahat-core-api",
      cwd: "/workspace/Jahat/server/core-api",
      script: "dist/main.js",
      env: {
        NODE_ENV: "production",
        PORT: "4000",
        DATABASE_URL: "postgresql://postgres:***@localhost:5432/jahat?schema=public",
        REDIS_URL: "redis://localhost:6379"
      }
    },
    {
      name: "jahat-ai-service",
      cwd: "/workspace/Jahat/server/ai-service",
      script: "dist/main.js",
      env: {
        NODE_ENV: "production",
        PORT: "5000",
        DATABASE_URL: "postgresql://postgres:***@localhost:5432/jahat?schema=public",
        REDIS_URL: "redis://localhost:6379",
        CORE_API_URL: "https://api.jahatedu.ir"
      }
    },
    {
      name: "jahat-web",
      cwd: "/workspace/Jahat/apps/web",
      script: "node_modules/next/dist/bin/next",
      args: "dev -p 3000",
      env: {
        NODE_ENV: "development",
        PORT: "3000",
        DATABASE_URL: "postgresql://postgres:***@localhost:5432/jahat?schema=public",
        AUTH_TRUST_HOST: "true",
        NEXTAUTH_URL: "https://test.jahatedu.ir",
        AUTH_SECRET: "75d691…1a36",
        JWT_SECRET: "ed4552…6a57",
        NEXTAUTH_SECRET: "75d691…1a36",
        CORE_API_URL: "https://api.jahatedu.ir",
        AI_API_URL: "https://ai.jahatedu.ir"
      }
    }
  ]
};
