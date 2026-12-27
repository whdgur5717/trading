import { resolve } from "node:path"
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare"
import type { NextConfig } from "next"

if (process.env.TRADING_ECS !== "1") initOpenNextCloudflareForDev()

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: resolve(__dirname, ".."),
  turbopack: { root: resolve(__dirname, "..") },
  experimental: {
    testProxy: process.env.PLAYWRIGHT_TEST === "true",
  },
}

export default nextConfig
