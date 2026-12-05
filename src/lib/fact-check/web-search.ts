import type { EvidenceSource } from "./types";

export type WebSource = Omit<EvidenceSource, "id">;

type TavilyResult = {
  title?: string;
  url?: string;
  content?: string;
  score?: number;
};

type TavilyResponse = {
  results?: TavilyResult[];
};

function isPublicWebUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    if (url.username || url.password) return false;

    const hostname = url.hostname.toLowerCase();
    if (
      hostname === "localhost" ||
      hostname.endsWith(".local") ||
      hostname === "::1" ||
      /^127\./.test(hostname) ||
      /^10\./.test(hostname) ||
      /^192\.168\./.test(hostname) ||
      /^169\.254\./.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(hostname)
    ) {
      return false;
    }

    return hostname.includes(".");
  } catch {
    return false;
  }
}

export function hasWebSearch() {
  return Boolean(process.env.TAVILY_API_KEY?.trim());
}

export async function searchWeb(
  query: string,
): Promise<{ sources: WebSource[]; warning: string | null }> {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) return { sources: [], warning: null };

  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        search_depth: "basic",
        max_results: 6,
        include_answer: false,
        include_raw_content: false,
        include_images: false,
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      const details = await response.text();
      console.error("Web search request failed", response.status, details);
      throw new Error("Web search request failed");
    }

    const data = (await response.json()) as TavilyResponse;
    const results = Array.isArray(data.results) ? data.results : [];
    const seen = new Set<string>();

    const sources = results.flatMap((result) => {
      const title = result.title?.replace(/\s+/g, " ").trim();
      const extract = result.content?.replace(/\s+/g, " ").trim();
      const url = result.url?.trim();

      if (!title || !extract || !url || !isPublicWebUrl(url) || seen.has(url)) {
        return [];
      }

      seen.add(url);
      return [
        {
          title,
          url,
          extract: extract.slice(0, 1600),
          position: 0,
        },
      ];
    });

    return { sources, warning: null };
  } catch (error) {
    console.error("Web search failed", error);
    return {
      sources: [],
      warning: "The web search service could not be reached.",
    };
  }
}