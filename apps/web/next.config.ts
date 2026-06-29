/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@agentgrid/core"],
  serverExternalPackages: ["@solana/web3.js"],
};

export default nextConfig;
