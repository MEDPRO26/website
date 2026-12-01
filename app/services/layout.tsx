import { HOMEPAGE_OG_IMAGE, HOMEPAGE_OG_ALT } from "@/lib/brand";
import { SERVICES_SEO } from "@/lib/public-page-seo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: SERVICES_SEO.title,
  description: SERVICES_SEO.description,
  alternates: { canonical: "/services" },
  openGraph: {
    type: "website",
    images: [{ url: HOMEPAGE_OG_IMAGE, alt: HOMEPAGE_OG_ALT }],
    title: SERVICES_SEO.title,
    description: SERVICES_SEO.description,
    url: "/services",
    locale: "fr_MA",
    siteName: "SOS Santé",
  },
  twitter: {
    card: "summary_large_image",
    images: [HOMEPAGE_OG_IMAGE],
    title: SERVICES_SEO.title,
    description: SERVICES_SEO.description,
  },
};

export default function ServicesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
