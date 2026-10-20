"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";

/**
 * Google search, kept on the server.
 *
 * The browser never sees the key: the action returns an answer and a handful of
 * sources, and the panel in the explorer renders them in place.
 *
 * There are two Google routes on purpose. A Programmable Search engine (key +
 * engine id) returns classic result links. Without an engine id — and the JSON
 * API no longer issues them to new projects — the same key is used for Gemini
 * with Google Search grounding, which answers the question and returns the
 * pages it read. Both give the panel the same shape.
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

type SearchResult = {
  title: string;
  link: string;
  snippet: string;
  source: string;
};

/** What either Google route hands back to the panel. */
type Found = {
  answer?: string;
  total?: string;
  results: SearchResult[];
  error?: string;
};

/** Host without the scheme or a leading www., for the result's source line. */
function hostOf(link: string) {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

async function programmableSearch(
  key: string,
  engine: string,
  query: string,
): Promise<Found> {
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
      signal: AbortSignal.timeout(12000),
    });
    data = (await response.json()) as typeof data;
    if (!response.ok) {
      return {
        results: [],
        error:
          response.status === 403
            ? "This Google key does not have access to Programmable Search."
            : data.error?.message || `Google search returned ${response.status}.`,
      };
    }
  } catch {
    return { results: [], error: "Google could not be reached. Try again in a moment." };
  }

  const results = (data.items ?? [])
    .filter((item) => item.title && item.link)
    .map((item) => ({
      title: item.title ?? "",
      link: item.link ?? "",
      snippet: (item.snippet ?? "").replace(/\s+/g, " ").trim(),
      source: item.displayLink ?? hostOf(item.link ?? ""),
    }));

  return {
    answer: results[0]?.snippet,
    total: data.searchInformation?.formattedTotalResults,
    results,
  };
}

type GroundingWeb = { uri?: string; title?: string; domain?: string };

async function groundedSearch(key: string, query: string): Promise<Found> {
  // The alias tracks whatever Flash model Google currently serves; pinning a
  // numbered model is what made the first request a 404 once 2.5 was retired.
  const model = process.env.GOOGLE_GEMINI_MODEL ?? "gemini-flash-latest";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;

  let data: {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      groundingMetadata?: { groundingChunks?: Array<{ web?: GroundingWeb }> };
      finishReason?: string;
    }>;
    error?: { message?: string; status?: string };
    promptFeedback?: { blockReason?: string };
  };
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Search for "${query}". In two or three sentences, say what this product is, who makes it, and one detail that sets it apart. Be factual and do not invent specifications.`,
              },
            ],
          },
        ],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 400 },
      }),
    });
    data = (await response.json()) as typeof data;
    if (!response.ok) {
      const message = data.error?.message ?? "";
      const denied = /denied access/i.test(message);
      const disabled =
        /SERVICE_DISABLED|API_KEY_SERVICE_BLOCKED|has not been used|is disabled|are blocked/i.test(
          message,
        );
      return {
        results: [],
        error: denied
          ? "Google has not granted search access to this key's project yet."
          : disabled
            ? "Search is not enabled for this Google key yet."
            : response.status === 429
              ? "The search quota is used up for now."
              : `Google could not answer that search (${response.status}${message ? `: ${message.slice(0, 120)}` : ""}).`,
      };
    }
  } catch {
    return { results: [], error: "Google could not be reached. Try again in a moment." };
  }

  const candidate = data.candidates?.[0];
  const answer = (candidate?.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  const seen = new Set<string>();
  const results: SearchResult[] = [];
  for (const chunk of candidate?.groundingMetadata?.groundingChunks ?? []) {
    const web = chunk.web;
    if (!web?.uri || seen.has(web.uri)) continue;
    seen.add(web.uri);
    results.push({
      title: web.title || web.domain || hostOf(web.uri) || "Source",
      link: web.uri,
      snippet: "",
      source: web.domain ?? "",
    });
    if (results.length >= 5) break;
  }

  if (!answer && results.length === 0) {
    return { results: [], error: "Google had no answer for this drive." };
  }
  return { answer: answer || undefined, results };
}

export const driveSearch = action({
  args: { query: v.string() },
  returns: resultValidator,
  handler: async (_ctx, args) => {
    const query = args.query.trim().replace(/\s+/g, " ").slice(0, 160);
    const cseKey = process.env.GOOGLE_SEARCH_API_KEY;
    const engine = process.env.GOOGLE_SEARCH_ENGINE_ID;
    // A Gemini API key is the route that works without a Programmable Search
    // engine. It is a separate secret because the two keys are issued by two
    // different Google products and either can be rotated on its own.
    const geminiKey = process.env.GEMINI_API_KEY ?? cseKey;

    if (!query) {
      return { configured: Boolean(cseKey || geminiKey), query, results: [] };
    }
    if (!geminiKey) {
      return { configured: false, query, results: [] };
    }

    const found =
      engine && cseKey
        ? await programmableSearch(cseKey, engine, query)
        : await groundedSearch(geminiKey, query);

    return {
      configured: true,
      query,
      answer: found.answer,
      total: found.total,
      results: found.results,
      error: found.error,
    };
  },
});
