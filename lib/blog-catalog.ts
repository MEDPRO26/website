import { cache } from "react";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { blogPosts } from "@/lib/blog";
import { convexToDisplay, mergeBlogLists } from "@/lib/blog-display";

export const loadBlogCatalog = cache(async () => {
  try {
    const rows = await fetchQuery(api.blogArticles.listPublished, {});
    return mergeBlogLists(blogPosts, rows.map(convexToDisplay));
  } catch {
    return mergeBlogLists(blogPosts, []);
  }
});
