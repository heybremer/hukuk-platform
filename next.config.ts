import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg", "mammoth", "unpdf","tesseract.js","@napi-rs/canvas"],
  experimental: { serverActions: { bodySizeLimit: "25mb" } },
};

export default nextConfig;
