import type { NextConfig } from "next";
import { X_ROBOTS_NOINDEX, allowIndexing } from "./lib/indexing";
import { BLOG_LINK_REDIRECTS } from "./lib/blog-link-redirects";

const noIndexHeaders = [{ key: "X-Robots-Tag", value: X_ROBOTS_NOINDEX }];

const nextConfig: NextConfig = {
  images: {
    // Allow sharper banners; default Next quality is 75 and rejects unlisted values.
    qualities: [75, 90],
  },
  async redirects() {
    return [
      ...BLOG_LINK_REDIRECTS.map((redirect) => ({ ...redirect, permanent: true })),
      {
        source: "/location-vente-materiel-medical-agadir",
        destination: "/agadir",
        permanent: true,
      },
      {
        source: "/location-vente-materiel-medical-rabat",
        destination: "/rabat",
        permanent: true,
      },
      {
        source: "/location-vente-materiel-medical-casablanca",
        destination: "/casablanca",
        permanent: true,
      },
      {
        source: "/location-vente-materiel-medical-marrakech",
        destination: "/marrakech",
        permanent: true,
      },
      {
        source: "/location-vente-materiel-medical-tanger",
        destination: "/tanger",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/prestataire",
        destination: "/supplier",
      },
      {
        source: "/prestataire/:path*",
        destination: "/supplier/:path*",
      },
    ];
  },
  async headers() {
    const swHeaders = [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600",
          },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];

    const crmHostNoIndex = ["www.s2mbo.com", "s2mbo.com"].map((host) => ({
      source: "/:path*",
      has: [{ type: "host" as const, value: host }],
      headers: noIndexHeaders,
    }));

    if (allowIndexing) {
      return [...swHeaders, ...crmHostNoIndex];
    }

    return [
      ...swHeaders,
      ...crmHostNoIndex,
      { source: "/:path*", headers: noIndexHeaders },
      { source: "/products/:path*", headers: noIndexHeaders },
      { source: "/services/:path*", headers: noIndexHeaders },
      {
        source: "/:path*\\.(jpg|jpeg|png|webp|gif|svg|ico)",
        headers: noIndexHeaders,
      },
    ];
  },
};

export default nextConfig;
