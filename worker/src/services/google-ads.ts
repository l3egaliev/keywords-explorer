import { resolveGeoTarget, resolveLanguageTarget } from "../config/geo";
import type { GoogleAdsEnv } from "../env";
import { isGoogleAdsConfigured } from "../env";

const DEFAULT_API_VERSION = "v24";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export type CompetitionLevel = "LOW" | "MEDIUM" | "HIGH" | "UNSPECIFIED";

export interface KeywordPlannerMetrics {
  keyword: string;
  avgMonthlySearches: number;
  competition: CompetitionLevel;
  competitionIndex?: number;
  cpcLow?: number;
  cpcHigh?: number;
}

interface KeywordMetricsJson {
  avgMonthlySearches?: string | number;
  competition?: CompetitionLevel;
  competitionIndex?: string | number;
  lowTopOfPageBidMicros?: string | number;
  highTopOfPageBidMicros?: string | number;
}

interface HistoricalResultJson {
  text?: string;
  keywordMetrics?: KeywordMetricsJson;
  keywordIdeaMetrics?: KeywordMetricsJson;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

function apiVersion(env: GoogleAdsEnv): string {
  const v = env.GOOGLE_ADS_API_VERSION?.trim();
  return v && /^v\d+(\.\d+)?$/.test(v) ? v : DEFAULT_API_VERSION;
}

function adsBase(env: GoogleAdsEnv): string {
  return `https://googleads.googleapis.com/${apiVersion(env)}`;
}

function parseNumber(value: string | number | undefined): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function microsToCurrency(micros: string | number | undefined): number | undefined {
  const n = parseNumber(micros);
  return n !== undefined ? Math.round((n / 1_000_000) * 100) / 100 : undefined;
}

function parseMetricsRow(row: HistoricalResultJson): KeywordPlannerMetrics | null {
  const metrics = row.keywordMetrics ?? row.keywordIdeaMetrics;
  const keyword = row.text?.trim().toLowerCase();
  if (!keyword || !metrics) return null;

  const avgMonthlySearches = parseNumber(metrics.avgMonthlySearches);
  if (avgMonthlySearches === undefined) return null;

  return {
    keyword,
    avgMonthlySearches,
    competition: metrics.competition ?? "UNSPECIFIED",
    competitionIndex: parseNumber(metrics.competitionIndex),
    cpcLow: microsToCurrency(metrics.lowTopOfPageBidMicros),
    cpcHigh: microsToCurrency(metrics.highTopOfPageBidMicros),
  };
}

function formatAdsError(status: number, body: string, method: string, version: string): string {
  if (body.includes("<!DOCTYPE html>") || body.includes("<html")) {
    return `Google Ads API ${method} failed (${status}). Endpoint ${version} may be unavailable — check GOOGLE_ADS_API_VERSION (current: ${version}).`;
  }
  try {
    const json = JSON.parse(body) as { error?: { message?: string; status?: string } };
    let msg = json.error?.message ?? body;
    if (status === 403) {
      msg += ". Частые причины: (1) Developer Token только Test Access — запроси Basic Access в API Center; (2) неверный CUSTOMER_ID / LOGIN_CUSTOMER_ID; (3) OAuth-аккаунт не имеет доступа. Открой /api/planner/diagnose";
    }
    return `Google Ads API ${method} failed: ${status} ${msg}`;
  } catch {
    const short = body.length > 300 ? `${body.slice(0, 300)}…` : body;
    return `Google Ads API ${method} failed: ${status} ${short}`;
  }
}

function cleanId(id?: string): string | undefined {
  if (!id) return undefined;
  return id.replace(/-/g, "");
}

interface AuthAttempt {
  label: string;
  customerId: string;
  loginCustomerId?: string;
}

function buildAuthAttempts(env: GoogleAdsEnv): AuthAttempt[] {
  const customerId = cleanId(env.GOOGLE_ADS_CUSTOMER_ID);
  const loginId = cleanId(env.GOOGLE_ADS_LOGIN_CUSTOMER_ID);
  if (!customerId) return [];

  const attempts: AuthAttempt[] = [{ label: "configured", customerId, loginCustomerId: loginId }];

  if (loginId && loginId !== customerId) {
    attempts.push({ label: "without_login_header", customerId });
    attempts.push({ label: "swapped_ids", customerId: loginId, loginCustomerId: customerId });
    attempts.push({ label: "login_as_customer", customerId: loginId });
  }

  return attempts;
}

function adsHeadersForAttempt(
  env: GoogleAdsEnv,
  accessToken: string,
  attempt: AuthAttempt,
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${accessToken}`,
    "developer-token": env.GOOGLE_ADS_DEVELOPER_TOKEN!,
  };
  if (attempt.loginCustomerId) {
    headers["login-customer-id"] = attempt.loginCustomerId;
  }
  return headers;
}

async function getAccessToken(env: GoogleAdsEnv): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value;
  }

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_ADS_CLIENT_ID!,
      client_secret: env.GOOGLE_ADS_CLIENT_SECRET!,
      refresh_token: env.GOOGLE_ADS_REFRESH_TOKEN!,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Google OAuth failed: ${res.status} ${err}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

async function adsPost<T>(
  env: GoogleAdsEnv,
  method: string,
  body: Record<string, unknown>,
): Promise<T> {
  const version = apiVersion(env);
  const accessToken = await getAccessToken(env);
  const attempts = buildAuthAttempts(env);
  let lastError = "Unknown error";

  for (const attempt of attempts) {
    const url = `${adsBase(env)}/customers/${attempt.customerId}:${method}`;
    const res = await fetch(url, {
      method: "POST",
      headers: adsHeadersForAttempt(env, accessToken, attempt),
      body: JSON.stringify(body),
    });

    if (res.ok) {
      return res.json() as Promise<T>;
    }

    const err = await res.text();
    lastError = formatAdsError(res.status, err, method, version);

    if (res.status !== 403) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError);
}

export interface GoogleAdsDiagnosis {
  apiVersion: string;
  accessibleCustomerIds: string[];
  configuredCustomerId: string | null;
  configuredLoginCustomerId: string | null;
  customerInAccessibleList: boolean;
  loginInAccessibleList: boolean;
  suggestions: string[];
}

export async function diagnoseGoogleAdsAccess(env: GoogleAdsEnv): Promise<GoogleAdsDiagnosis> {
  const version = apiVersion(env);
  const customerId = cleanId(env.GOOGLE_ADS_CUSTOMER_ID) ?? null;
  const loginId = cleanId(env.GOOGLE_ADS_LOGIN_CUSTOMER_ID) ?? null;
  const suggestions: string[] = [];
  let accessibleCustomerIds: string[] = [];

  if (!isGoogleAdsConfigured(env)) {
    return {
      apiVersion: version,
      accessibleCustomerIds: [],
      configuredCustomerId: customerId,
      configuredLoginCustomerId: loginId,
      customerInAccessibleList: false,
      loginInAccessibleList: false,
      suggestions: ["Заполни все GOOGLE_ADS_* переменные в .dev.vars"],
    };
  }

  try {
    const accessToken = await getAccessToken(env);
    const res = await fetch(`${adsBase(env)}/customers:listAccessibleCustomers`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "developer-token": env.GOOGLE_ADS_DEVELOPER_TOKEN!,
      },
    });

    if (res.ok) {
      const data = (await res.json()) as { resourceNames?: string[] };
      accessibleCustomerIds =
        data.resourceNames?.map((r) => r.replace("customers/", "")).filter(Boolean) ?? [];
    } else {
      suggestions.push(`listAccessibleCustomers failed: ${res.status}`);
    }
  } catch (err) {
    suggestions.push(err instanceof Error ? err.message : "OAuth failed");
  }

  const customerInList = customerId ? accessibleCustomerIds.includes(customerId) : false;
  const loginInList = loginId ? accessibleCustomerIds.includes(loginId) : false;

  if (accessibleCustomerIds.length > 0) {
    if (!customerInList) {
      suggestions.push(
        `CUSTOMER_ID (${customerId}) нет в списке доступных OAuth-аккаунтов: ${accessibleCustomerIds.join(", ")}`,
      );
    }
    if (loginId && !loginInList) {
      suggestions.push(
        `LOGIN_CUSTOMER_ID (${loginId}) нет в списке доступных. Возможно, это MCC — он может не отображаться здесь, но должен быть связан с клиентом.`,
      );
    }
    if (accessibleCustomerIds.length === 1 && loginId) {
      suggestions.push(
        "У OAuth только 1 аккаунт — убери GOOGLE_ADS_LOGIN_CUSTOMER_ID и оставь только CUSTOMER_ID.",
      );
    }
  }

  if (customerId && loginId && customerId !== loginId) {
    suggestions.push(
      "Проверь: CUSTOMER_ID = рекламный аккаунт (клиент), LOGIN_CUSTOMER_ID = MCC. Если 403 — попробуй поменять их местами.",
    );
  }

  suggestions.push(
    "Developer Token со статусом Test Access работает только с test accounts. Для реального аккаунта запроси Basic Access: https://ads.google.com/aw/apicenter",
  );
  suggestions.push(
    "OAuth refresh token должен быть получен тем же Google-аккаунтом, что имеет доступ к рекламному аккаунту.",
  );

  return {
    apiVersion: version,
    accessibleCustomerIds,
    configuredCustomerId: customerId,
    configuredLoginCustomerId: loginId,
    customerInAccessibleList: customerInList,
    loginInAccessibleList: loginInList,
    suggestions,
  };
}

export async function fetchHistoricalMetrics(
  env: GoogleAdsEnv,
  keywords: string[],
  country: string,
  lang: string,
): Promise<Map<string, KeywordPlannerMetrics>> {
  const result = new Map<string, KeywordPlannerMetrics>();
  if (!isGoogleAdsConfigured(env) || keywords.length === 0) return result;

  const unique = [...new Set(keywords.map((k) => k.trim().toLowerCase()).filter(Boolean))];
  const batchSize = 50;

  for (let i = 0; i < unique.length; i += batchSize) {
    const batch = unique.slice(i, i + batchSize);
    const data = await adsPost<{ results?: HistoricalResultJson[] }>(
      env,
      "generateKeywordHistoricalMetrics",
      {
        keywords: batch,
        geoTargetConstants: [resolveGeoTarget(country)],
        language: resolveLanguageTarget(lang),
        keywordPlanNetwork: "GOOGLE_SEARCH",
        includeAdultKeywords: false,
      },
    );

    for (const row of data.results ?? []) {
      const parsed = parseMetricsRow(row);
      if (parsed) result.set(parsed.keyword, parsed);
    }

    if (i + batchSize < unique.length) {
      await sleep(300);
    }
  }

  return result;
}

export async function fetchKeywordIdeas(
  env: GoogleAdsEnv,
  seed: string,
  country: string,
  lang: string,
  pageSize = 100,
): Promise<Map<string, KeywordPlannerMetrics>> {
  const result = new Map<string, KeywordPlannerMetrics>();
  if (!isGoogleAdsConfigured(env)) return result;

  const data = await adsPost<{ results?: HistoricalResultJson[] }>(
    env,
    "generateKeywordIdeas",
    {
      keywordSeed: { keywords: [seed] },
      geoTargetConstants: [resolveGeoTarget(country)],
      language: resolveLanguageTarget(lang),
      keywordPlanNetwork: "GOOGLE_SEARCH",
      includeAdultKeywords: false,
      pageSize,
    },
  );

  for (const row of data.results ?? []) {
    const parsed = parseMetricsRow(row);
    if (parsed) result.set(parsed.keyword, parsed);
  }

  return result;
}

export async function fetchPlannerMetrics(
  env: GoogleAdsEnv,
  seed: string,
  keywords: string[],
  country: string,
  lang: string,
): Promise<{ metrics: Map<string, KeywordPlannerMetrics>; warnings: string[] }> {
  const merged = new Map<string, KeywordPlannerMetrics>();
  const warnings: string[] = [];

  try {
    const ideas = await fetchKeywordIdeas(env, seed, country, lang);
    for (const [k, v] of ideas) merged.set(k, v);
  } catch (err) {
    warnings.push(err instanceof Error ? err.message : "generateKeywordIdeas failed");
  }

  try {
    const historical = await fetchHistoricalMetrics(env, keywords.slice(0, 200), country, lang);
    for (const [k, v] of historical) merged.set(k, v);
  } catch (err) {
    warnings.push(err instanceof Error ? err.message : "generateKeywordHistoricalMetrics failed");
  }

  if (merged.size === 0 && warnings.length > 0) {
    throw new Error(warnings.join("; "));
  }

  return { metrics: merged, warnings };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

