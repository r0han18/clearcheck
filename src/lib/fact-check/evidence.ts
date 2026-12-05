import type { EvidenceSource } from "./types";
import { hasWebSearch, searchWeb } from "./web-search";

type WikipediaPage = {
  pageid?: number;
  title?: string;
  fullurl?: string;
  extract?: string;
  index?: number;
};

type WikipediaResponse = {
  query?: {
    pages?: WikipediaPage[];
  };
};

export type EvidenceResult = {
  sources: Omit<EvidenceSource, "id">[];
  warning: string | null;
};

const WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php";
const RESULT_LIMIT = 3;

function canonicalArticleUrl(title: string) {
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(
    title.trim().replace(/ /g, "_"),
  )}`;
}

function safeArticleUrl(page: WikipediaPage) {
  if (!page.fullurl || !page.title) {
    return page.title ? canonicalArticleUrl(page.title) : null;
  }

  try {
    const url = new URL(page.fullurl);
    const isWikipediaArticle =
      url.protocol === "https:" &&
      url.hostname === "en.wikipedia.org" &&
      url.pathname.startsWith("/wiki/");

    return isWikipediaArticle ? url.toString() : canonicalArticleUrl(page.title);
  } catch {
    return canonicalArticleUrl(page.title);
  }
}

const delay = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

async function fetchWikipedia(params: URLSearchParams, attempt = 0) {
  const response = await fetch(`${WIKIPEDIA_API}?${params}`, {
    headers: {
      Accept: "application/json",
      "User-Agent": "ClearCheckPrototype/0.1 (educational fact-checking app)",
    },
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(12_000),
  });

  if ((response.status === 429 || response.status >= 500) && attempt < 1) {
    const retryAfter = Number(response.headers.get("retry-after"));
    await delay(
      Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 3000)
        : 1200,
    );
    return fetchWikipedia(params, attempt + 1);
  }

  if (!response.ok) {
    throw new Error(`Wikipedia returned HTTP ${response.status}`);
  }

  return (await response.json()) as WikipediaResponse;
}

async function fetchExtracts(pageIds: number[]) {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    prop: "extracts|info",
    inprop: "url",
    pageids: pageIds.join("|"),
    exchars: "1200",
    exintro: "1",
    explaintext: "1",
    exlimit: "max",
    redirects: "1",
  });

  const data = await fetchWikipedia(params);
  const pages = Array.isArray(data.query?.pages) ? data.query.pages : [];

  return new Map(
    pages.flatMap((page) => {
      if (!page.pageid || !page.extract) return [];
      const extract = page.extract.replace(/\s+/g, " ").trim();
      return extract ? [[page.pageid, extract.slice(0, 1400)]] : [];
    }),
  );
}

async function searchWikipedia(query: string) {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    generator: "search",
    gsrsearch: query,
    gsrlimit: String(RESULT_LIMIT),
    gsrnamespace: "0",
    prop: "info",
    inprop: "url",
    redirects: "1",
  });

  const data = await fetchWikipedia(params);
  const pages = (Array.isArray(data.query?.pages) ? data.query.pages : [])
    .sort((a, b) => (a.index ?? 999) - (b.index ?? 999))
    .slice(0, RESULT_LIMIT);

  const pageIds = pages.flatMap((page) =>
    page.pageid ? [page.pageid] : [],
  );

  let extracts = new Map<number, string>();
  if (pageIds.length > 0) {
    try {
      extracts = await fetchExtracts(pageIds);
    } catch (error) {
      // Keep the relevant links even if the separate extract request fails.
      console.warn("Wikipedia extract retrieval failed", error);
    }
  }

  return pages.flatMap((page) => {
    const title = page.title?.trim();
    const url = safeArticleUrl(page);

    if (!title || !url) return [];

    return [
      {
        title,
        url,
        extract: page.pageid ? (extracts.get(page.pageid) ?? "") : "",
        position: 0,
      },
    ];
  });
}

const stopWords = new Set([
  "about",
  "after",
  "all",
  "also",
  "and",
  "any",
  "are",
  "because",
  "been",
  "before",
  "being",
  "between",
  "but",
  "can",
  "could",
  "did",
  "does",
  "for",
  "from",
  "had",
  "has",
  "have",
  "how",
  "into",
  "its",
  "just",
  "more",
  "most",
  "not",
  "our",
  "out",
  "over",
  "should",
  "than",
  "that",
  "the",
  "their",
  "there",
  "these",
  "they",
  "this",
  "those",
  "through",
  "very",
  "was",
  "were",
  "what",
  "when",
  "where",
  "which",
  "while",
  "who",
  "why",
  "will",
  "with",
  "would",
  "you",
  "your",
]);

const genericClaimWords = new Set([
  "actually",
  "became",
  "become",
  "becomes",
  "claim",
  "fact",
  "gain",
  "gained",
  "get",
  "gets",
  "getting",
  "got",
  "gotten",
  "really",
  "receive",
  "received",
  "true",
  "false",
]);

const qualifierWords = new Set([
  "alive",
  "current",
  "currently",
  "dating",
  "dead",
  "divorced",
  "engaged",
  "husband",
  "married",
  "partner",
  "relationship",
  "separated",
  "single",
  "spouse",
  "unmarried",
  "wife",
]);

const relationshipWords = new Set([
  "dating",
  "divorced",
  "engaged",
  "husband",
  "married",
  "partner",
  "relationship",
  "separated",
  "single",
  "spouse",
  "unmarried",
  "wife",
]);

const relationshipEvidenceWords = [
  "dating",
  "divorc",
  "engag",
  "husband",
  "married",
  "marriage",
  "partner",
  "relationship",
  "separat",
  "single",
  "spouse",
  "unmarried",
  "wedding",
  "wife",
];

const freshnessWords = new Set([
  "current",
  "currently",
  "latest",
  "now",
  "recent",
  "recently",
  "today",
]);

function claimWords(claim: string) {
  return claim
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !stopWords.has(word));
}

function entityPhrases(claim: string) {
  const capitalizedPhrases =
    claim.match(
      /\b\p{Lu}[\p{L}\p{M}'’.-]*(?:(?:\s+(?:al|bin|da|de|del|della|der|di|of|the|van|von))*\s+\p{Lu}[\p{L}\p{M}'’.-]*)+/gu,
    ) ?? [];

  const inferredPhrase = claim.match(
    /^([\p{L}][\p{L}\s.'’-]{1,60}?)\s+(?:is|are|was|were|has|have|had|got|gets)\b/iu,
  )?.[1];

  const phrases = [...capitalizedPhrases];

  // Handles lowercase input such as "sourav joshi is currently single".
  if (phrases.length === 0 && inferredPhrase) {
    const words = inferredPhrase.trim().split(/\s+/);
    if (words.length >= 2 && words.length <= 4) {
      phrases.push(words.slice(-2).join(" "));
    }
  }

  return [
    ...new Set(
      phrases
        .map((phrase) =>
          phrase
            .replace(/^(?:The|A|An)\s+/i, "")
            .trim()
            .split(/\s+/)
            .filter(Boolean),
        )
        .map((tokens) => {
          while (
            tokens.length > 2 &&
            (stopWords.has(tokens[0].toLowerCase()) ||
              qualifierWords.has(tokens[0].toLowerCase()) ||
              genericClaimWords.has(tokens[0].toLowerCase()))
          ) {
            tokens.shift();
          }

          while (
            tokens.length > 2 &&
            (stopWords.has(tokens[tokens.length - 1].toLowerCase()) ||
              qualifierWords.has(tokens[tokens.length - 1].toLowerCase()) ||
              genericClaimWords.has(tokens[tokens.length - 1].toLowerCase()))
          ) {
            tokens.pop();
          }

          return tokens.join(" ");
        })
        .filter((phrase) => phrase.split(/\s+/).length >= 2),
    ),
  ];
}

function entityMatchTerms(claim: string) {
  return [
    ...new Set(
      entityPhrases(claim)
        .flatMap((phrase) =>
          phrase
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, " ")
            .split(/\s+/),
        )
        .filter(
          (word) =>
            word.length > 2 &&
            !stopWords.has(word) &&
            !genericClaimWords.has(word) &&
            !qualifierWords.has(word),
        ),
    ),
  ];
}

function hasEntity(claim: string) {
  return entityMatchTerms(claim).length > 0;
}

function topicWords(claim: string) {
  const entityAware = hasEntity(claim);

  return [
    ...new Set(
      claimWords(claim).filter(
        (word) =>
          !/^\d+$/.test(word) &&
          !genericClaimWords.has(word) &&
          !(entityAware && qualifierWords.has(word)),
      ),
    ),
  ];
}

function searchQueries(claim: string) {
  const entity = entityPhrases(claim)[0];
  const words = claimWords(claim).filter(
    (word) => !genericClaimWords.has(word),
  );
  const topics = topicWords(claim);

  return [
    entity ? `"${entity}"` : null,
    entity,
    claim.trim(),
    words.slice(0, 8).join(" "),
    topics.slice(0, 8).join(" "),
    topics.slice(0, 4).join(" "),
  ].filter(
    (query, index, queries): query is string =>
      Boolean(query) && queries.indexOf(query) === index,
  );
}

function limitedSearchQueries(claim: string) {
  return searchQueries(claim).slice(0, 4);
}

function webSearchQuery(claim: string) {
  const entity = entityPhrases(claim)[0];
  if (!entity) return claim;

  const words = claimWords(claim);
  const qualifiers = words.filter((word) => qualifierWords.has(word));
  const relationshipClaim = words.some((word) => relationshipWords.has(word));

  if (relationshipClaim) {
    return [
      `"${entity}"`,
      ...new Set([
        ...qualifiers,
        "married",
        "wife",
        "relationship",
      ]),
    ].join(" ");
  }

  const entityTerms = new Set(entityMatchTerms(claim));
  const predicateTerms = topicWords(claim)
    .filter((word) => !entityTerms.has(word))
    .slice(0, 6);

  return [`"${entity}"`, ...new Set([...qualifiers, ...predicateTerms])].join(
    " ",
  );
}

function termAppearsIn(text: string, term: string) {
  if (text.includes(term)) return true;

  // A small prefix check catches simple variants such as India/Indian and
  // independence/independent without introducing a full search dependency.
  return term.length >= 5 && text.includes(term.slice(0, 5));
}

function relevantSources(
  claim: string,
  sources: Omit<EvidenceSource, "id">[],
) {
  const entityTerms = entityMatchTerms(claim);
  const words = claimWords(claim);
  const relationshipClaim =
    entityTerms.length > 0 &&
    words.some((word) => relationshipWords.has(word));

  return sources.filter((source) => {
    const searchableText = `${source.title} ${source.extract}`.toLowerCase();

    if (entityTerms.length > 0) {
      const matchesEntity = entityTerms.every((term) =>
        termAppearsIn(searchableText, term),
      );
      if (!matchesEntity) return false;

      // For relationship claims, a page that merely mentions the person is
      // not enough. It must contain relationship-related evidence.
      if (
        relationshipClaim &&
        !relationshipEvidenceWords.some((term) =>
          searchableText.includes(term),
        )
      ) {
        return false;
      }

      return true;
    }

    const topics = topicWords(claim);
    if (topics.length === 0) return true;

    const requiredMatches =
      topics.length <= 2 ? topics.length : topics.length <= 4 ? 2 : 3;
    const matches = topics.filter((term) =>
      termAppearsIn(searchableText, term),
    );

    return matches.length >= requiredMatches;
  });
}

function mergeSources(
  current: Omit<EvidenceSource, "id">[],
  incoming: Omit<EvidenceSource, "id">[],
) {
  const seen = new Set(current.map((source) => source.url));
  const merged = [...current];

  for (const source of incoming) {
    if (seen.has(source.url)) continue;
    seen.add(source.url);
    merged.push(source);
    if (merged.length === RESULT_LIMIT) break;
  }

  return merged.map((source, index) => ({
    ...source,
    position: index + 1,
  }));
}

export async function retrieveEvidence(claim: string): Promise<EvidenceResult> {
  try {
    const words = claimWords(claim);
    const needsFreshWebEvidence =
      words.some((word) => freshnessWords.has(word)) ||
      (hasEntity(claim) &&
        words.some((word) => relationshipWords.has(word)));

    let wikipediaSources: Omit<EvidenceSource, "id">[] = [];
    let warning: string | null = null;

    // Search the original wording first, then simpler topic queries. Filter
    // every batch so loosely related pages are not added just to reach three.
    try {
      const queries = limitedSearchQueries(claim);
      for (const [index, query] of queries.entries()) {
        const results = await searchWikipedia(query);
        wikipediaSources = mergeSources(
          wikipediaSources,
          relevantSources(claim, results),
        );

        if (wikipediaSources.length >= RESULT_LIMIT) break;
        if (index < queries.length - 1) await delay(250);
      }
    } catch (error) {
      // Web search can still provide evidence if Wikipedia is rate-limited.
      console.error("Wikipedia retrieval failed", error);
      warning = "Wikipedia could not be reached.";
    }

    let sources = wikipediaSources;

    // Use web search for current/relationship claims, and as a fallback when
    // Wikipedia cannot provide enough relevant sources.
    if (
      hasWebSearch() &&
      (needsFreshWebEvidence || wikipediaSources.length < RESULT_LIMIT)
    ) {
      const webResult = await searchWeb(webSearchQuery(claim));
      const webSources = relevantSources(claim, webResult.sources);

      sources = needsFreshWebEvidence
        ? mergeSources(webSources, wikipediaSources)
        : mergeSources(wikipediaSources, webSources);

      if (webResult.warning && sources.length === 0) {
        warning = webResult.warning;
      }
    }

    if (sources.length > 0) {
      warning = null;
    }

    sources = sources.map((source, index) => ({
      ...source,
      position: index + 1,
    }));

    return { sources, warning };
  } catch (error) {
    console.error("Evidence retrieval failed", error);
    return {
      sources: [],
      warning:
        "The evidence service could not be reached. No verdict was generated.",
    };
  }
}