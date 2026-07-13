import { env } from "prisma/config";
import { defineConfig } from "prisma/config";

console.log("env('DATABASE_URL') type:", typeof env("DATABASE_URL"));
console.log("env('DATABASE_URL') value:", env("DATABASE_URL"));
