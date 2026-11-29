import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg", "mammoth", "unpdf", "iyzipay"],
  experimental: { serverActions: { bodySizeLimit: "25mb" } },
};

export default nextConfig;
