import { HOMEPAGE_OG_IMAGE, HOMEPAGE_OG_ALT } from "@/lib/brand";
import type { Metadata } from "next";
import HomePage from "@/components/home-page";
import { HOME_SEO } from "@/lib/public-page-seo";

export const metadata: Metadata = {
  title: HOME_SEO.title,
  description: HOME_SEO.description,
  openGraph: {
    type: "website",
    locale: "fr_MA",
    siteName: "SOS Santé",
    images: [{ url: HOMEPAGE_OG_IMAGE, alt: HOMEPAGE_OG_ALT }],
    title: HOME_SEO.title,
    description: HOME_SEO.description,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    images: [HOMEPAGE_OG_IMAGE],
    title: HOME_SEO.title,
    description: HOME_SEO.description,
  },
};

export default function Page() {
  return <HomePage />;
}
