"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";

/**
 * Google search, kept on the server.
 *
 * The browser never sees the API key, and the panel in the explorer never has
 * to leave the page: the action returns the top results and the snippet Google
 * gives for the drive, and the UI renders them in place.
 *
 * Two environment variables are needed. Without them the action says so
 * plainly instead of failing, so the panel can explain what is missing.
 */
const resultValidator = v.object({
  configured: v.boolean(),
  query: v.string(),
  answer: v.optional(v.string()),
  total: v.optional(v.string()),
  results: v.array(
    v.object({
      title: v.string(),
      link: v.string(),
      snippet: v.string(),
      source: v.string(),
    }),
  ),
  error: v.optional(v.string()),
});

type SearchItem = {
  title?: string;
  link?: string;
  snippet?: string;
  displayLink?: string;
};

export const driveSearch = action({
  args: { query: v.string() },
  returns: resultValidator,
  handler: async (_ctx, args) => {
    const query = args.query.trim().replace(/\s+/g, " ").slice(0, 160);
    const key = process.env.GOOGLE_SEARCH_API_KEY;
    const engine = process.env.GOOGLE_SEARCH_ENGINE_ID;

    if (!query) {
      return { configured: Boolean(key && engine), query, results: [] };
    }
    if (!key || !engine) {
      return { configured: false, query, results: [] };
    }

    const url = new URL("https://www.googleapis.com/customsearch/v1");
    url.searchParams.set("key", key);
    url.searchParams.set("cx", engine);
    url.searchParams.set("q", query);
    url.searchParams.set("num", "5");
    url.searchParams.set("safe", "active");

    let data: {
      items?: SearchItem[];
      searchInformation?: { formattedTotalResults?: string };
      error?: { message?: string };
    };
    try {
      const response = await fetch(url, {
        headers: { accept: "application/json" },
      });
      if (!response.ok) {
        return {
          configured: true,
          query,
          results: [],
          error:
            response.status === 403
              ? "Google refused the request. Check that the API key allows Custom Search and that the engine ID is correct."
              : `Google search returned ${response.status}.`,
        };
      }
      data = (await response.json()) as typeof data;
    } catch {
      return {
        configured: true,
        query,
        results: [],
        error: "Google could not be reached. Try again in a moment.",
      };
    }

    const results = (data.items ?? [])
      .filter((item) => item.title && item.link)
      .map((item) => ({
        title: item.title ?? "",
        link: item.link ?? "",
        snippet: (item.snippet ?? "").replace(/\s+/g, " ").trim(),
        source: item.displayLink ?? "",
      }));

    return {
      configured: true,
      query,
      answer: results[0]?.snippet,
      total: data.searchInformation?.formattedTotalResults,
      results,
    };
  },
});
