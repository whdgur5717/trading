import { resolve } from "node:path"
import type { NextConfig } from "next"

if (process.env.NODE_ENV === "development") {
  process.env.VISIT_PASSWORD ??= crypto.randomUUID()
  process.env.BACKEND_SERVICE_TOKEN ??= "local"
}

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: resolve(__dirname, ".."),
  turbopack: { root: resolve(__dirname, "..") },
  experimental: {
    testProxy: process.env.PLAYWRIGHT_TEST === "true",
  },
}

export default nextConfig
