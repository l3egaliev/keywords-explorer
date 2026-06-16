/** Google Ads geo target + language criterion IDs */
export const GEO_TARGETS: Record<string, string> = {
  us: "geoTargetConstants/2840",
  gb: "geoTargetConstants/2826",
  de: "geoTargetConstants/2276",
  fr: "geoTargetConstants/2250",
  es: "geoTargetConstants/2724",
  br: "geoTargetConstants/2076",
  in: "geoTargetConstants/2356",
  ru: "geoTargetConstants/2643",
};

export const LANGUAGE_TARGETS: Record<string, string> = {
  en: "languageConstants/1000",
  ru: "languageConstants/1031",
  de: "languageConstants/1001",
  fr: "languageConstants/1002",
  es: "languageConstants/1003",
  pt: "languageConstants/1014",
};

/** Top 5 markets for global volume breakdown */
export const TOP_GLOBAL_MARKETS = [
  { code: "us", name: "United States", flag: "🇺🇸", lang: "en", weight: 0.27 },
  { code: "fr", name: "France", flag: "🇫🇷", lang: "fr", weight: 0.13 },
  { code: "gb", name: "United Kingdom", flag: "🇬🇧", lang: "en", weight: 0.07 },
  { code: "br", name: "Brazil", flag: "🇧🇷", lang: "pt", weight: 0.06 },
  { code: "es", name: "Spain", flag: "🇪🇸", lang: "es", weight: 0.05 },
] as const;

export const TOP5_MARKET_COVERAGE = TOP_GLOBAL_MARKETS.reduce((s, m) => s + m.weight, 0);

export function resolveGeoTarget(country: string): string {
  return GEO_TARGETS[country.toLowerCase()] ?? GEO_TARGETS.us;
}

export function resolveLanguageTarget(lang: string): string {
  return LANGUAGE_TARGETS[lang.toLowerCase()] ?? LANGUAGE_TARGETS.en;
}

export function marketLangForCountry(code: string): string {
  const market = TOP_GLOBAL_MARKETS.find((m) => m.code === code);
  return market?.lang ?? "en";
}
