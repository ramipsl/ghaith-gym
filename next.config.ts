import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Arabic is the default and canonical language of the site.
      { source: "/", destination: "/ar", permanent: false },
    ];
  },

  async headers() {
    return [
      {
        // Scene media is versioned by filename and never mutated in place, so
        // it can be cached hard. A re-encode gets a new filename.
        source: "/video/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
