import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets the owner preview the dev server from a phone on the home network (dev only; no effect on the live site).
  allowedDevOrigins: ["192.168.1.14"],
};

export default nextConfig;
