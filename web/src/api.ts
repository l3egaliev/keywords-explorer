export type SearchIntent = "informational" | "commercial" | "transactional" | "navigational";
export type VolumeSource = "estimated" | "google_ads";
export type CompetitionLevel = "LOW" | "MEDIUM" | "HIGH" | "UNSPECIFIED";

export interface KeywordResult {
  keyword: string;
  source: "base" | "alphabet" | "question" | "trend" | "planner";
  wordCount: number;
  intent: SearchIntent;
  opportunityScore: number;
  trafficPotential: number;
  estMonthlyTraffic: number;
  volumeSource: VolumeSource;
  searchVolume?: number;
  competition?: CompetitionLevel;
  competitionIndex?: number;
  cpcLow?: number;
  cpcHigh?: number;
  trendInterest?: number;
}

export interface PlannerStatus {
  configured: boolean;
  enabled: boolean;
  keywordsWithVolume: number;
  error?: string;
}

export interface ExploreResponse {
  seed: string;
  country: string;
  language: string;
  total: number;
  keywords: KeywordResult[];
  relatedQueries: string[];
  risingQueries: string[];
  totalTrafficPotential: number;
  planner: PlannerStatus;
  fetchedAt: string;
}

export interface PlannerConfigStatus {
  configured: boolean;
  customerId: string | null;
}

export interface GlobalVolumeResponse {
  keyword: string;
  globalVolume: number;
  volumeSource: VolumeSource;
  countries: Array<{
    code: string;
    name: string;
    flag: string;
    volume: number;
    share: number;
  }>;
}

export async function fetchGlobalVolume(params: {
  keyword: string;
  country: string;
  lang: string;
  localVolume: number;
}): Promise<GlobalVolumeResponse> {
  const search = new URLSearchParams({
    keyword: params.keyword,
    country: params.country,
    lang: params.lang,
    localVolume: String(params.localVolume),
  });

  const res = await fetch(`/api/volume/global?${search}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? `Request failed (${res.status})`);
  }
  return res.json();
}

export async function fetchPlannerStatus(): Promise<PlannerConfigStatus> {
  const res = await fetch("/api/planner/status");
  if (!res.ok) return { configured: false, customerId: null };
  return res.json();
}

export async function exploreKeywords(params: {
  seed: string;
  country: string;
  lang: string;
  mode: "quick" | "full";
  planner?: boolean;
}): Promise<ExploreResponse> {
  const search = new URLSearchParams({
    seed: params.seed,
    country: params.country,
    lang: params.lang,
    mode: params.mode,
  });
  if (params.planner === false) search.set("planner", "0");

  const res = await fetch(`/api/explore?${search}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? `Request failed (${res.status})`);
  }
  return res.json();
}

export function exportCsv(keywords: KeywordResult[]): string {
  const header =
    "keyword,source,word_count,intent,volume_source,search_volume,competition,competition_index,cpc_low,cpc_high,traffic_potential,est_monthly_traffic,opportunity_score,trend_interest";
  const rows = keywords.map((k) =>
    [
      `"${k.keyword.replace(/"/g, '""')}"`,
      k.source,
      k.wordCount,
      k.intent,
      k.volumeSource,
      k.searchVolume ?? "",
      k.competition ?? "",
      k.competitionIndex ?? "",
      k.cpcLow ?? "",
      k.cpcHigh ?? "",
      k.trafficPotential,
      k.estMonthlyTraffic,
      k.opportunityScore,
      k.trendInterest ?? "",
    ].join(","),
  );
  return [header, ...rows].join("\n");
}

export function downloadCsv(keywords: KeywordResult[], seed: string) {
  const csv = exportCsv(keywords);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `keywords-${seed.replace(/\s+/g, "-")}-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function formatTrafficVolume(volume: number): string {
  if (volume >= 1_000_000) return `${(volume / 1_000_000).toFixed(1)}M`;
  if (volume >= 1_000) return `${(volume / 1_000).toFixed(1)}K`;
  return volume.toString();
}

export function formatCpc(low?: number, high?: number): string {
  if (low === undefined && high === undefined) return "—";
  if (low !== undefined && high !== undefined) return `$${low}–$${high}`;
  if (low !== undefined) return `$${low}`;
  return `$${high}`;
}

export const COMPETITION_LABELS: Record<CompetitionLevel, string> = {
  LOW: "Low",
  MEDIUM: "Med",
  HIGH: "High",
  UNSPECIFIED: "—",
};

export const COMPETITION_COLORS: Record<CompetitionLevel, string> = {
  LOW: "text-emerald-400",
  MEDIUM: "text-amber-400",
  HIGH: "text-red-400",
  UNSPECIFIED: "text-gray-500",
};
