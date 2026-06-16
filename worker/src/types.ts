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

export interface SuggestResponse {
  query: string;
  suggestions: string[];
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
