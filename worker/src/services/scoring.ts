import type { SearchIntent } from "../types";

const COMMERCIAL = /\b(best|top|review|reviews|compare|comparison|vs|alternative|cheap|price|cost|buy|discount|deal)\b/i;
const TRANSACTIONAL = /\b(buy|purchase|order|shop|download|free trial|coupon|near me|hire|book)\b/i;
const NAVIGATIONAL = /\b(login|sign in|official|website|app)\b/i;
const INFORMATIONAL = /\b(how|what|why|when|where|who|guide|tutorial|tips|meaning|definition|example)\b/i;

export function classifyIntent(keyword: string): SearchIntent {
  if (TRANSACTIONAL.test(keyword)) return "transactional";
  if (NAVIGATIONAL.test(keyword)) return "navigational";
  if (COMMERCIAL.test(keyword)) return "commercial";
  if (INFORMATIONAL.test(keyword)) return "informational";
  return "informational";
}

export function scoreOpportunity(keyword: string, source: string): number {
  const words = keyword.trim().split(/\s+/).length;
  let score = 50;

  if (words >= 4) score += 18;
  else if (words === 3) score += 10;
  else if (words === 2) score += 4;
  else score -= 8;

  if (/\?/.test(keyword)) score += 6;
  if (INFORMATIONAL.test(keyword)) score += 5;
  if (TRANSACTIONAL.test(keyword)) score -= 4;
  if (NAVIGATIONAL.test(keyword)) score -= 12;

  if (source === "question") score += 8;
  if (source === "trend") score += 12;
  if (source === "planner") score += 6;

  return Math.max(0, Math.min(100, Math.round(score)));
}

export function normalizeKeyword(keyword: string): string {
  return keyword.trim().toLowerCase().replace(/\s+/g, " ");
}

export interface TrafficSignals {
  bestSuggestRank: number;
  suggestHits: number;
  source: string;
  wordCount: number;
  intent: SearchIntent;
  trendInterest?: number;
  isRising?: boolean;
}

export function estimateMonthlyTraffic(
  signals: TrafficSignals,
  seedTrendInterest: number,
): number {
  const seedVolume =
    seedTrendInterest > 0
      ? Math.round(400 + Math.pow(seedTrendInterest / 100, 1.8) * 120_000)
      : 2_500;

  const rankFactor = 1 / (1 + signals.bestSuggestRank * 0.14);
  const hitsFactor = Math.min(1, 0.35 + signals.suggestHits * 0.1);

  const lengthFactor =
    signals.wordCount <= 2 ? 0.9 : signals.wordCount === 3 ? 0.55 : 0.32;

  const sourceFactor: Record<string, number> = {
    base: 1,
    trend: signals.isRising ? 0.8 : 0.55,
    question: 0.38,
    alphabet: 0.48,
    planner: 0.65,
  };

  const intentFactor: Record<SearchIntent, number> = {
    transactional: 1.12,
    commercial: 1.06,
    informational: 0.88,
    navigational: 0.55,
  };

  const trendBoost = signals.trendInterest
    ? 0.6 + (signals.trendInterest / 100) * 0.4
    : 1;

  const raw =
    seedVolume *
    rankFactor *
    hitsFactor *
    lengthFactor *
    (sourceFactor[signals.source] ?? 0.45) *
    intentFactor[signals.intent] *
    trendBoost;

  return Math.max(10, Math.round(raw));
}

export function scoreTrafficPotential(
  estMonthlyTraffic: number,
  maxInSet: number,
): number {
  if (maxInSet <= 0) return 0;
  const relative = (estMonthlyTraffic / maxInSet) * 100;
  const logScaled = Math.log10(estMonthlyTraffic + 10) * 22;
  return Math.max(0, Math.min(100, Math.round(relative * 0.55 + logScaled * 0.45)));
}

export function formatTrafficVolume(volume: number): string {
  if (volume >= 1_000_000) return `${(volume / 1_000_000).toFixed(1)}M`;
  if (volume >= 1_000) return `${(volume / 1_000).toFixed(1)}K`;
  return volume.toString();
}
