import {
  TOP5_MARKET_COVERAGE,
  TOP_GLOBAL_MARKETS,
  marketLangForCountry,
} from "../config/geo";
import type { GoogleAdsEnv } from "../env";
import { isGoogleAdsConfigured } from "../env";
import { fetchHistoricalMetrics } from "./google-ads";
import type { VolumeSource } from "../types";

export interface CountryVolume {
  code: string;
  name: string;
  flag: string;
  volume: number;
  share: number;
}

export interface GlobalVolumeResult {
  keyword: string;
  globalVolume: number;
  volumeSource: VolumeSource;
  countries: CountryVolume[];
}

function buildBreakdown(volumes: Record<string, number>): CountryVolume[] {
  const entries = TOP_GLOBAL_MARKETS.map((m) => ({
    ...m,
    volume: volumes[m.code] ?? 0,
  }));

  const top5Sum = entries.reduce((s, e) => s + e.volume, 0);
  const globalVolume = Math.round(top5Sum / TOP5_MARKET_COVERAGE);

  return entries
    .map((e) => ({
      code: e.code,
      name: e.name,
      flag: e.flag,
      volume: e.volume,
      share: globalVolume > 0 ? Math.round((e.volume / globalVolume) * 100) : 0,
    }))
    .sort((a, b) => b.volume - a.volume);
}

function globalFromBreakdown(countries: CountryVolume[]): number {
  const top5Sum = countries.reduce((s, c) => s + c.volume, 0);
  return Math.round(top5Sum / TOP5_MARKET_COVERAGE);
}

export function estimateGlobalVolume(
  keyword: string,
  localVolume: number,
  localCountry: string,
): GlobalVolumeResult {
  const market = TOP_GLOBAL_MARKETS.find((m) => m.code === localCountry.toLowerCase());
  const weight = market?.weight ?? 0.12;
  const globalVolume = Math.max(localVolume, Math.round(localVolume / weight));

  const volumes: Record<string, number> = {};
  for (const m of TOP_GLOBAL_MARKETS) {
    volumes[m.code] = Math.round(globalVolume * m.weight);
  }

  if (market) {
    volumes[market.code] = Math.max(volumes[market.code], localVolume);
  }

  const countries = buildBreakdown(volumes);

  return {
    keyword,
    globalVolume: globalFromBreakdown(countries),
    volumeSource: "estimated",
    countries,
  };
}

export async function fetchGlobalVolume(
  env: GoogleAdsEnv,
  keyword: string,
  lang: string,
  fallbackLocalVolume?: number,
  localCountry?: string,
): Promise<GlobalVolumeResult> {
  const normalized = keyword.trim().toLowerCase();

  if (!isGoogleAdsConfigured(env)) {
    if (fallbackLocalVolume && localCountry) {
      return estimateGlobalVolume(normalized, fallbackLocalVolume, localCountry);
    }
    return estimateGlobalVolume(normalized, 100, "us");
  }

  const volumes: Record<string, number> = {};
  const warnings: string[] = [];

  await Promise.all(
    TOP_GLOBAL_MARKETS.map(async (market) => {
      try {
        const metrics = await fetchHistoricalMetrics(
          env,
          [normalized],
          market.code,
          marketLangForCountry(market.code) || lang,
        );
        const row = metrics.get(normalized);
        if (row) volumes[market.code] = row.avgMonthlySearches;
      } catch (err) {
        warnings.push(err instanceof Error ? err.message : market.code);
      }
    }),
  );

  const hasAdsData = Object.values(volumes).some((v) => v > 0);

  if (!hasAdsData) {
    if (fallbackLocalVolume && localCountry) {
      return estimateGlobalVolume(normalized, fallbackLocalVolume, localCountry);
    }
    throw new Error(warnings.join("; ") || "No volume data for top markets");
  }

  const countries = buildBreakdown(volumes);

  return {
    keyword: normalized,
    globalVolume: globalFromBreakdown(countries),
    volumeSource: "google_ads",
    countries,
  };
}
