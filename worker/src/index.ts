import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Env } from "./env";
import { isGoogleAdsConfigured } from "./env";
import {
  buildExpansionQueries,
  fetchAutocomplete,
  fetchAutocompleteBatch,
} from "./services/autocomplete";
import { fetchGlobalVolume } from "./services/global-volume";
import { diagnoseGoogleAdsAccess, fetchPlannerMetrics } from "./services/google-ads";
import {
  classifyIntent,
  estimateMonthlyTraffic,
  normalizeKeyword,
  scoreOpportunity,
  scoreTrafficPotential,
} from "./services/scoring";
import { countryToGeo, fetchTrends } from "./services/trends";
import type { ExploreResponse, GlobalVolumeResponse, KeywordResult, SuggestResponse } from "./types";

const app = new Hono<{ Bindings: Env }>();

app.use("/api/*", cors());

app.get("/api/health", (c) =>
  c.json({ ok: true, service: "keyword-explorer", planner: isGoogleAdsConfigured(c.env) }),
);

app.get("/api/planner/status", (c) =>
  c.json({
    configured: isGoogleAdsConfigured(c.env),
    customerId: c.env.GOOGLE_ADS_CUSTOMER_ID
      ? maskId(c.env.GOOGLE_ADS_CUSTOMER_ID)
      : null,
    loginCustomerId: c.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID
      ? maskId(c.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID)
      : null,
  }),
);

app.get("/api/planner/diagnose", async (c) => {
  if (!isGoogleAdsConfigured(c.env)) {
    return c.json({ error: "Google Ads not configured" }, 400);
  }
  const diagnosis = await diagnoseGoogleAdsAccess(c.env);
  return c.json(diagnosis);
});

app.get("/api/suggest", async (c) => {
  const q = c.req.query("q")?.trim();
  if (!q) return c.json({ error: "Missing q parameter" }, 400);

  const country = c.req.query("country") ?? "us";
  const language = c.req.query("lang") ?? "en";

  const suggestions = await fetchAutocomplete(q, { country, language });
  const body: SuggestResponse = { query: q, suggestions };
  return c.json(body);
});

app.get("/api/volume/global", async (c) => {
  const keyword = c.req.query("keyword")?.trim();
  if (!keyword) return c.json({ error: "Missing keyword parameter" }, 400);

  const lang = c.req.query("lang") ?? "en";
  const country = c.req.query("country") ?? "us";
  const localVolume = Number(c.req.query("localVolume") ?? 0);

  try {
    const result = await fetchGlobalVolume(
      c.env,
      keyword,
      lang,
      localVolume > 0 ? localVolume : undefined,
      country,
    );
    const body: GlobalVolumeResponse = result;
    return c.json(body);
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : "Failed to fetch global volume" },
      500,
    );
  }
});

interface KeywordDraft {
  keyword: string;
  source: KeywordResult["source"];
  wordCount: number;
  intent: KeywordResult["intent"];
  opportunityScore: number;
  trendInterest?: number;
  bestSuggestRank: number;
  suggestHits: number;
  isRising: boolean;
}

app.get("/api/explore", async (c) => {
  const seed = c.req.query("seed")?.trim();
  if (!seed) return c.json({ error: "Missing seed parameter" }, 400);

  const country = c.req.query("country") ?? "us";
  const language = c.req.query("lang") ?? "en";
  const mode = c.req.query("mode") === "full" ? "full" : "quick";
  const usePlanner = c.req.query("planner") !== "0";

  const geo = countryToGeo(country);
  const expansionQueries = buildExpansionQueries(seed, mode);

  const [batchResults, trends] = await Promise.all([
    fetchAutocompleteBatch(expansionQueries, { country, language }, mode === "full" ? 6 : 8),
    fetchTrends(seed, geo),
  ]);

  const keywordMap = new Map<string, KeywordDraft>();
  const risingSet = new Set(trends.risingQueries.map(normalizeKeyword));

  function upsertKeyword(
    keyword: string,
    source: KeywordResult["source"],
    opts: { rank?: number; trendInterest?: number; isRising?: boolean } = {},
  ) {
    const normalized = normalizeKeyword(keyword);
    if (!normalized || normalized.length < 2) return;
    if (normalized === normalizeKeyword(seed) && source !== "base") return;

    const existing = keywordMap.get(normalized);
    const rank = opts.rank ?? 99;
    const isRising = opts.isRising ?? risingSet.has(normalized);

    if (!existing) {
      keywordMap.set(normalized, {
        keyword: normalized,
        source,
        wordCount: normalized.split(/\s+/).length,
        intent: classifyIntent(normalized),
        opportunityScore: scoreOpportunity(normalized, source),
        trendInterest: opts.trendInterest,
        bestSuggestRank: rank,
        suggestHits: rank < 99 ? 1 : 0,
        isRising,
      });
      return;
    }

    if (opts.trendInterest && !existing.trendInterest) {
      existing.trendInterest = opts.trendInterest;
    }
    if (isRising) existing.isRising = true;
    if (rank < existing.bestSuggestRank) existing.bestSuggestRank = rank;
    if (rank < 99) existing.suggestHits += 1;
    if (source === "trend" || source === "base" || source === "planner") {
      existing.source = source;
    }
  }

  for (const suggestions of batchResults.values()) {
    suggestions.forEach((suggestion, index) => {
      const lower = suggestion.toLowerCase();
      const source: KeywordResult["source"] =
        lower.startsWith("how ") || lower.startsWith("what ") || lower.startsWith("why ")
          ? "question"
          : "alphabet";
      upsertKeyword(suggestion, source, { rank: index });
    });
  }

  upsertKeyword(seed, "base", { rank: 0, trendInterest: trends.interest });

  for (const q of trends.relatedQueries) upsertKeyword(q, "trend", { rank: 1 });
  for (const q of trends.risingQueries) upsertKeyword(q, "trend", { rank: 0, isRising: true });

  let plannerStatus: ExploreResponse["planner"] = {
    configured: isGoogleAdsConfigured(c.env),
    enabled: false,
    keywordsWithVolume: 0,
  };

  let plannerMetrics = new Map<string, import("./services/google-ads").KeywordPlannerMetrics>();
  let plannerWarnings: string[] = [];

  if (usePlanner && isGoogleAdsConfigured(c.env)) {
    try {
      const draftKeywords = [...keywordMap.keys()];
      const plannerResult = await fetchPlannerMetrics(
        c.env,
        seed,
        draftKeywords,
        country,
        language,
      );
      plannerMetrics = plannerResult.metrics;
      plannerWarnings = plannerResult.warnings;

      for (const [kw, metrics] of plannerMetrics) {
        if (!keywordMap.has(kw)) {
          upsertKeyword(kw, "planner", { rank: 2 });
        }
      }

      plannerStatus = {
        configured: true,
        enabled: true,
        keywordsWithVolume: plannerMetrics.size,
        error: plannerWarnings.length > 0 ? plannerWarnings.join("; ") : undefined,
      };
    } catch (err) {
      plannerStatus = {
        configured: true,
        enabled: false,
        keywordsWithVolume: 0,
        error: err instanceof Error ? err.message : "Planner request failed",
      };
    }
  }

  const drafts = [...keywordMap.values()];
  const trafficEstimates = drafts.map((d) =>
    estimateMonthlyTraffic(
      {
        bestSuggestRank: d.bestSuggestRank,
        suggestHits: d.suggestHits,
        source: d.source,
        wordCount: d.wordCount,
        intent: d.intent,
        trendInterest: d.trendInterest,
        isRising: d.isRising,
      },
      trends.interest,
    ),
  );

  const keywordsWithEstimates: KeywordResult[] = drafts.map((d, i) => {
    const planner = plannerMetrics.get(d.keyword);
    const hasVolume = planner !== undefined && planner.avgMonthlySearches > 0;
    const estMonthlyTraffic = hasVolume ? planner.avgMonthlySearches : trafficEstimates[i];

    return {
      keyword: d.keyword,
      source: d.source,
      wordCount: d.wordCount,
      intent: d.intent,
      opportunityScore: d.opportunityScore,
      trafficPotential: 0,
      estMonthlyTraffic,
      volumeSource: hasVolume ? "google_ads" : "estimated",
      searchVolume: hasVolume ? planner.avgMonthlySearches : undefined,
      competition: planner?.competition,
      competitionIndex: planner?.competitionIndex,
      cpcLow: planner?.cpcLow,
      cpcHigh: planner?.cpcHigh,
      trendInterest: d.trendInterest,
    };
  });

  const maxTraffic = Math.max(...keywordsWithEstimates.map((k) => k.estMonthlyTraffic), 1);

  const keywords = keywordsWithEstimates
    .map((k) => ({
      ...k,
      trafficPotential: scoreTrafficPotential(k.estMonthlyTraffic, maxTraffic),
    }))
    .sort(
      (a, b) =>
        b.estMonthlyTraffic - a.estMonthlyTraffic ||
        b.trafficPotential - a.trafficPotential ||
        a.keyword.localeCompare(b.keyword),
    );

  const totalTrafficPotential = keywords.reduce((sum, k) => sum + k.estMonthlyTraffic, 0);

  if (plannerStatus.enabled) {
    plannerStatus.keywordsWithVolume = keywords.filter((k) => k.volumeSource === "google_ads").length;
  }

  const body: ExploreResponse = {
    seed,
    country,
    language,
    total: keywords.length,
    keywords,
    relatedQueries: trends.relatedQueries,
    risingQueries: trends.risingQueries,
    totalTrafficPotential,
    planner: plannerStatus,
    fetchedAt: new Date().toISOString(),
  };

  return c.json(body);
});

function maskId(id: string): string {
  const clean = id.replace(/-/g, "");
  if (clean.length <= 4) return "****";
  return `${"*".repeat(clean.length - 4)}${clean.slice(-4)}`;
}

export default app;

