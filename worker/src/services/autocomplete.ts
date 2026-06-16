const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export interface AutocompleteOptions {
  country?: string;
  language?: string;
}

export async function fetchAutocomplete(
  query: string,
  options: AutocompleteOptions = {},
): Promise<string[]> {
  const { country = "us", language = "en" } = options;
  const url = new URL("https://suggestqueries.google.com/complete/search");
  url.searchParams.set("client", "firefox");
  url.searchParams.set("q", query);
  url.searchParams.set("hl", language);
  url.searchParams.set("gl", country);

  const response = await fetch(url.toString(), {
    headers: { "User-Agent": USER_AGENT },
  });

  if (!response.ok) {
    throw new Error(`Autocomplete failed: ${response.status}`);
  }

  const data = (await response.json()) as [string, unknown[]];
  const suggestions = data[1] ?? [];

  return suggestions
    .map((item) => {
      if (typeof item === "string") return item;
      if (Array.isArray(item) && typeof item[0] === "string") return item[0];
      return null;
    })
    .filter((item): item is string => Boolean(item));
}

export async function fetchAutocompleteBatch(
  queries: string[],
  options: AutocompleteOptions = {},
  concurrency = 8,
): Promise<Map<string, string[]>> {
  const results = new Map<string, string[]>();
  const queue = [...queries];

  async function worker() {
    while (queue.length > 0) {
      const query = queue.shift();
      if (!query) break;
      try {
        const suggestions = await fetchAutocomplete(query, options);
        results.set(query, suggestions);
      } catch {
        results.set(query, []);
      }
      await sleep(80);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}

const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");
const QUESTION_PREFIXES = [
  "how",
  "what",
  "why",
  "when",
  "where",
  "who",
  "which",
  "can",
  "does",
  "is",
  "are",
  "best",
  "top",
  "vs",
];

export function buildExpansionQueries(seed: string, mode: "quick" | "full"): string[] {
  const trimmed = seed.trim();
  const queries = new Set<string>([trimmed, `${trimmed} `]);

  for (const prefix of QUESTION_PREFIXES) {
    queries.add(`${prefix} ${trimmed}`);
    queries.add(`${trimmed} ${prefix}`);
  }

  const letters = mode === "full" ? ALPHABET : ALPHABET.slice(0, 8);
  for (const letter of letters) {
    queries.add(`${trimmed} ${letter}`);
    queries.add(`${letter} ${trimmed}`);
  }

  return [...queries];
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export { ALPHABET, QUESTION_PREFIXES };
