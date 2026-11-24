import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    // The seeded service listings (and therefore the home showcase) point at
    // Unsplash, so `next/image` needs the host allow-listed to optimize them.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
}

export default nextConfig
