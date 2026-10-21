"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";

/**
 * Google search, kept on the server.
 *
 * The browser never sees the key: the action returns an answer and a handful of
 * sources, and the panel in the explorer renders them in place.
 *
 * Three routes, tried in order of how much of Google's own listing they return.
 * Serper runs the query a browser would and hands back the organic results;
 * a Programmable Search engine returns classic result links; and the Gemini key
 * answers with Google Search grounding, returning the pages it read. Whichever
 * route answers first wins, so one expired key does not take the panel down
 * while another one still works. All three give the panel the same shape.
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

type SearchResult = {
  title: string;
  link: string;
  snippet: string;
  source: string;
};

/** What any of the routes hands back to the panel. */
type Found = {
  answer?: string;
  total?: string;
  results: SearchResult[];
  error?: string;
};

/** A route that produced nothing, kept so the panel can say why. */
type Attempt = { route: string; error: string };

/** Host without the scheme or a leading www., for the result's source line. */
function hostOf(link: string) {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function tidy(value: string | undefined) {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function keep(results: SearchResult[]) {
  return results.filter((item) => Boolean(item.title && item.link));
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function messageOf(data: Record<string, unknown>): string {
  const error = data.error as { message?: string } | undefined;
  return tidy(error?.message);
}

/**
 * Serper: a real Google results page, parsed. This is the route that works when
 * Google's own APIs are not open to the project.
 */
async function serperSearch(key: string, query: string): Promise<Found> {
  let response: Response;
  try {
    response = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": key, "content-type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ q: query, num: 5, gl: "us", hl: "en" }),
    });
  } catch {
    return { results: [], error: "Search could not be reached." };
  }

  const data = await readJson(response);
  if (!response.ok) {
    return {
      results: [],
      error:
        response.status === 401 || response.status === 403
          ? "The search key was rejected."
          : response.status === 429
            ? "The search quota is used up for now."
            : `Search returned ${response.status}${messageOf(data) ? `: ${messageOf(data)}` : "."}`,
    };
  }

  const organic = (data.organic as Array<{ title?: string; link?: string; snippet?: string }>) ?? [];
  const answerBox = data.answerBox as { answer?: string; snippet?: string } | undefined;
  const searchInformation = data.searchInformation as
    | { formattedTotalResults?: string }
    | undefined;

  const results = keep(
    organic.slice(0, 5).map((item) => ({
      title: tidy(item.title),
      link: item.link ?? "",
      snippet: tidy(item.snippet),
      source: hostOf(item.link ?? ""),
    })),
  );
  const answer = tidy(answerBox?.answer || answerBox?.snippet || organic[0]?.snippet);

  if (!answer && results.length === 0) {
    return { results: [], error: "That search returned no results." };
  }
  return { answer: answer || undefined, total: searchInformation?.formattedTotalResults, results };
}

/** Programmable Search: classic Google results, five per query. */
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

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    return { results: [], error: "Google could not be reached." };
  }

  const data = await readJson(response);
  if (!response.ok) {
    return {
      results: [],
      error:
        response.status === 403
          ? "This Google key does not have access to Programmable Search."
          : response.status === 429
            ? "The search quota is used up for now."
            : messageOf(data) || `Google search returned ${response.status}.`,
    };
  }

  const items = (data.items as Array<{
    title?: string;
    link?: string;
    snippet?: string;
    displayLink?: string;
  }>) ?? [];
  const searchInformation = data.searchInformation as
    | { formattedTotalResults?: string }
    | undefined;

  const results = keep(
    items.map((item) => ({
      title: tidy(item.title),
      link: item.link ?? "",
      snippet: tidy(item.snippet),
      source: item.displayLink ?? hostOf(item.link ?? ""),
    })),
  );

  return {
    answer: results[0]?.snippet,
    total: searchInformation?.formattedTotalResults,
    results,
  };
}

type GroundingWeb = { uri?: string; title?: string; domain?: string };

/** One earlier exchange in the panel, kept so a follow-up has context. */
type Turn = { query: string; answer: string };

/** Gemini with Google Search grounding: an answer plus the pages behind it. */
async function groundedSearch(
  key: string,
  query: string,
  history: Turn[],
  context: string,
): Promise<Found> {
  // The alias tracks whatever Flash model Google currently serves; pinning a
  // numbered model is what made the first request a 404 once 2.5 was retired.
  const model = process.env.GOOGLE_GEMINI_MODEL ?? "gemini-flash-latest";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        contents: [
          // The earlier exchanges go back as their own turns, so "and how do I
          // open it?" is answered about the drive on screen and not about
          // whatever the words mean on their own.
          ...history.slice(-4).flatMap((turn) => [
            { role: "user", parts: [{ text: turn.query }] },
            { role: "model", parts: [{ text: turn.answer }] },
          ]),
          {
            role: "user",
            parts: [
              {
                text: [
                  context ? `About the ${context}.` : "",
                  history.length
                    ? `Follow-up question: "${query}".`
                    : `Search for "${query}".`,
                  "Answer in four to six sentences, concretely: what it is, who makes it, how it is built or how it comes apart, and one detail that sets it apart.",
                  "Use the search results; do not invent specifications or steps you cannot see.",
                  "Plain prose, no headings, no lists, no markdown.",
                ]
                  .filter(Boolean)
                  .join(" "),
              },
            ],
          },
        ],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 700 },
      }),
    });
  } catch {
    return { results: [], error: "Google could not be reached." };
  }

  const data = (await readJson(response)) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      groundingMetadata?: { groundingChunks?: Array<{ web?: GroundingWeb }> };
    }>;
    error?: { message?: string };
  };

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

  const candidate = data.candidates?.[0];
  const answer = tidy(
    (candidate?.content?.parts ?? []).map((part) => part.text ?? "").join(" "),
  );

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
  args: {
    query: v.string(),
    /** What the user is looking at, so a follow-up stays about this device. */
    context: v.optional(v.string()),
    /** Earlier questions and answers, oldest first. */
    history: v.optional(
      v.array(v.object({ query: v.string(), answer: v.string() })),
    ),
  },
  returns: resultValidator,
  handler: async (_ctx, args) => {
    const query = tidy(args.query).slice(0, 160);
    const context = tidy(args.context).slice(0, 120);
    const history = (args.history ?? [])
      .map((turn) => ({ query: tidy(turn.query).slice(0, 160), answer: tidy(turn.answer).slice(0, 1200) }))
      .filter((turn) => turn.query && turn.answer);
    // A plain results engine has no memory: the device's name rides along with
    // a follow-up so the results are still about this drive. Gemini gets it as
    // context instead, because its own turn history already carries the rest.
    const searchQuery = history.length && context ? `${context} ${query}` : query;
    // The keys arrive under whichever name the deployment's key store uses:
    // the Custom Search key is filed as SEARCH_API_KEY on the hosted project.
    const cseKey =
      process.env.GOOGLE_SEARCH_API_KEY ??
      process.env.SEARCH_API_KEY ??
      process.env.NONPROD_APPLE_DEVICE_SEARCH_KEY;
    const engine = process.env.GOOGLE_SEARCH_ENGINE_ID ?? process.env.GOOGLE_CSE_ID;
    const serperKey = process.env.SERPER_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY ?? cseKey;
    const configured = Boolean(cseKey || serperKey || geminiKey);

    if (!query) {
      return { configured, query, results: [] };
    }
    if (!configured) {
      return { configured: false, query, results: [] };
    }

    /*
     * Gemini first when there is a key for it: it is the route that answers in
     * prose and can hold a conversation, and a follow-up needs both. Serper and
     * Programmable Search are the fallbacks — a listing and one snippet are
     * still better than an empty panel when the answer route is not open.
     */
    const routes: Array<{ route: string; run: () => Promise<Found> }> = [];
    if (geminiKey)
      routes.push({ route: "gemini", run: () => groundedSearch(geminiKey, query, history, context) });
    if (serperKey) routes.push({ route: "serper", run: () => serperSearch(serperKey, searchQuery) });
    if (cseKey && engine)
      routes.push({ route: "programmable", run: () => programmableSearch(cseKey, engine, searchQuery) });

    const failures: Attempt[] = [];
    for (const { route, run } of routes) {
      let found: Found;
      try {
        found = await run();
      } catch {
        failures.push({ route, error: "The search could not be completed." });
        continue;
      }
      const results = keep(found.results);
      if (results.length > 0 || found.answer) {
        return {
          configured: true,
          query,
          answer: found.answer,
          total: found.total,
          results,
        };
      }
      failures.push({ route, error: found.error ?? "That search returned no results." });
    }

    return {
      configured: true,
      query,
      results: [],
      error:
        failures[0]?.error ??
        "Google returned no results for this drive. Try again in a moment.",
    };
  },
});
