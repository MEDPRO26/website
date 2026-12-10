"use client";

import Image from "next/image";
import Link from "next/link";
import { useSelectedCity } from "@/hooks/use-selected-city";
import { locationRentalProductPath, venteProductPath } from "@/lib/routes";
import { ARTICLE_PROMOTIONS, type ArticlePromoId } from "@/lib/article-promotions";

export function ArticlePromoBanner({ id }: { id: ArticlePromoId }) {
  const { citySlug } = useSelectedCity();
  const promotion = ARTICLE_PROMOTIONS[id];
  const href = "productSlug" in promotion
    ? locationRentalProductPath(promotion.productSlug, citySlug)
    : "saleProductSlug" in promotion
      ? venteProductPath(promotion.saleProductSlug, citySlug)
      : promotion.href;

  return (
    <aside id={`article-offer-${id}`} aria-label="Offre SOS Santé" className="scroll-mt-28 my-10 sm:my-12">
      <Link
        href={href}
        aria-label={promotion.label}
        className="block overflow-hidden rounded-2xl border border-primary/15 bg-white transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        <Image
          src={promotion.image}
          alt={promotion.alt}
          width={2172}
          height={724}
          sizes="(min-width: 1024px) 768px, (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)"
          className="h-auto w-full"
        />
        <span className="flex items-center justify-center gap-2 px-4 py-3 font-heading text-sm font-semibold text-primary sm:hidden">
          {promotion.label}
          <span aria-hidden="true">→</span>
        </span>
      </Link>
    </aside>
  );
}
