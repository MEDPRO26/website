import { Fragment } from "react";
import Image from "next/image";
import Link from "next/link";
import type { DisplayBlogPost } from "@/lib/blog-display";
import { isRemoteImage, postCategoryHref } from "@/lib/blog-display";
import {
  stripBodyH1,
  stripFaqSectionFromHtml,
  stripKnownFaqsFromHtml,
  extractFaqsFromHtml,
} from "@/lib/markdown";
import { ABOUT_PATH, ABOUT_SHORT } from "@/lib/about-content";
import { SITE_NAME } from "@/lib/brand";
import { scrollableBlogTables } from "@/lib/blog-table-layout";
import { articlePromoParts, articlePromoForHeading } from "@/lib/article-promotions";
import { ArticlePromoBanner } from "@/components/article-promo-banner";

function MaterialIcon({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}

export function BlogArticleBody({ post }: { post: DisplayBlogPost }) {
  const extractedFaqs = post.html ? extractFaqsFromHtml(post.html) : [];
  const faqs = post.faqs.length > 0 ? post.faqs : extractedFaqs;
  const bodyHtml = post.html
    ? scrollableBlogTables(
        stripKnownFaqsFromHtml(
          stripFaqSectionFromHtml(stripBodyH1(post.html)),
          faqs,
        ),
      )
    : undefined;

  return (
    <>
      <header className="mb-8">
        <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-on-surface-variant">
          <Link
            href={postCategoryHref(post)}
            className="rounded-full bg-primary/10 px-3 py-1 font-medium text-primary hover:bg-primary/15"
          >
            {post.category}
          </Link>
          <span className="inline-flex items-center gap-1">
            <MaterialIcon name="schedule" className="text-base" />
            {post.readTime}
          </span>
          <time dateTime={post.publishedAt}>
            {new Date(post.publishedAt).toLocaleDateString("fr-FR", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </time>
          {post.modifiedAt > post.publishedAt ? (
            <span>
              Mis à jour le{" "}
              <time dateTime={post.modifiedAt}>
                {new Date(post.modifiedAt).toLocaleDateString("fr-FR", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </time>
            </span>
          ) : null}
        </div>
        <h1 className="font-heading mb-4 text-2xl font-bold leading-tight text-primary sm:text-3xl md:text-4xl lg:text-5xl">
          {post.title}
        </h1>
        {post.excerpt ? (
          <p className="blog-excerpt font-body text-lg leading-relaxed text-on-surface-variant sm:text-xl">
            {post.excerpt}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap items-start gap-3 rounded-2xl border border-surface-container-high bg-surface-container-low/40 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MaterialIcon name="menu_book" className="text-xl" />
          </div>
          <div className="min-w-0">
            <p className="font-heading text-sm font-semibold text-primary">
              Publié par{" "}
              <Link
                href={`${ABOUT_PATH}#nos-guides`}
                className="underline-offset-2 hover:underline"
              >
                {post.author || SITE_NAME}
              </Link>
            </p>
            <p className="mt-1 font-body text-sm leading-relaxed text-on-surface-variant">
              {ABOUT_SHORT}{" "}
              <Link
                href={ABOUT_PATH}
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                En savoir plus
              </Link>
            </p>
          </div>
        </div>
        <p className="mt-4 font-body text-sm leading-relaxed text-on-surface-variant">
          Ces informations aident à préparer votre demande de matériel ou
          d’accompagnement. Pour les soins, le choix d’un traitement ou les
          réglages d’un appareil, suivez les consignes du professionnel de santé
          qui vous accompagne.
        </p>
      </header>

      {bodyHtml ? (
        articlePromoParts(bodyHtml, post.slug).map((part, index) =>
          part.type === "promotion" ? (
            <ArticlePromoBanner key={part.id} id={part.id} />
          ) : (
            <div
              key={`article-section-${index}`}
              className="blog-prose font-body text-base leading-relaxed text-on-surface-variant sm:text-lg [&_a]:text-primary [&_a]:underline [&_h2]:font-heading [&_h2]:mb-4 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-primary sm:[&_h2]:text-2xl [&_h3]:font-heading [&_h3]:mb-3 [&_h3]:mt-6 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-primary [&_img]:my-6 [&_img]:h-auto [&_img]:w-full [&_img]:rounded-2xl [&_li]:mb-1 [&_ol]:mb-6 [&_ol]:ml-5 [&_ol]:list-decimal [&_p]:mb-5 [&_table]:mb-6 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-outline-variant/40 [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:border-outline-variant/40 [&_th]:bg-surface-container-low [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_ul]:mb-6 [&_ul]:ml-5 [&_ul]:list-disc"
              dangerouslySetInnerHTML={{ __html: part.html }}
            />
          ),
        )
      ) : (
        <div className="prose prose-lg max-w-none">
          {post.sections?.map((section, index) => {
            switch (section.type) {
              case "paragraph":
                return (
                  <p
                    key={index}
                    className="font-body mb-5 text-base leading-relaxed text-on-surface-variant sm:text-lg"
                  >
                    {section.content}
                  </p>
                );
              case "heading": {
                const promoId = articlePromoForHeading(section.content, post.slug);
                return (
                  <Fragment key={index}>
                    {promoId ? <ArticlePromoBanner id={promoId} /> : null}
                    <h2 className="font-heading mb-4 mt-8 text-xl font-semibold text-primary sm:text-2xl">
                      {section.content}
                    </h2>
                  </Fragment>
                );
              }
              case "list":
                return (
                  <ul
                    key={index}
                    className="mb-6 ml-5 list-disc space-y-2 font-body text-base text-on-surface-variant sm:text-lg"
                  >
                    {section.items?.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                );
              case "tip":
                return (
                  <div
                    key={index}
                    className="mb-6 rounded-2xl border-l-4 border-primary bg-primary/5 p-5"
                  >
                    <p className="font-heading mb-1 font-semibold text-primary">
                      {section.title}
                    </p>
                    <p className="font-body text-base text-on-surface-variant sm:text-lg">
                      {section.content}
                    </p>
                  </div>
                );
              case "image":
                return (
                  <figure key={index} className="my-8">
                    <Image
                      src={section.src}
                      alt={section.alt}
                      width={section.width}
                      height={section.height}
                      sizes="(min-width: 1024px) 768px, 100vw"
                      className="h-auto w-full rounded-2xl"
                    />
                    <figcaption className="mt-3 font-body text-sm leading-relaxed text-on-surface-variant">
                      {section.caption}
                    </figcaption>
                  </figure>
                );
              case "links":
                return (
                  <ul key={index} className="mb-6 space-y-3">
                    {section.items.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className="font-body text-primary underline underline-offset-4 hover:text-primary-container"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                );
              default:
                return null;
            }
          })}
        </div>
      )}

      {faqs.length > 0 ? (
        <div className="mt-12">
          <h2 className="font-heading mb-6 text-2xl font-semibold text-secondary">
            Questions fréquentes
          </h2>
          <div className="space-y-5">
            {faqs.map((faq, index) => (
              <div
                key={`${faq.question}-${index}`}
                className="rounded-2xl border border-surface-container bg-white p-4 sm:p-5"
              >
                <h3 className="font-heading text-base font-semibold text-primary sm:text-lg">
                  {faq.question}
                </h3>
                <p className="mt-2 font-body text-sm leading-relaxed text-on-surface-variant sm:text-base">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {post.sources && post.sources.length > 0 ? (
        <aside
          aria-label="Sources de l’article"
          className="mt-10 border-t border-outline-variant/30 pt-6"
        >
          <h2 className="font-heading mb-3 text-lg font-semibold text-primary">
            Sources et notices
          </h2>
          <ul className="space-y-2 font-body text-sm leading-relaxed">
            {post.sources.map((source) => (
              <li key={source.href}>
                <a
                  href={source.href}
                  className="text-primary underline underline-offset-4 hover:text-primary-container"
                >
                  {source.label}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      ) : null}
    </>
  );
}

export function BlogFeaturedImage({
  src,
  alt,
  priority = false,
}: {
  src: string;
  alt: string;
  priority?: boolean;
}) {
  const remote = isRemoteImage(src);
  return (
    <div className="relative aspect-[16/9] overflow-hidden rounded-3xl shadow-xl">
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        unoptimized={remote}
        sizes="(min-width: 1024px) 66vw, 100vw"
        className="object-cover"
      />
    </div>
  );
}
