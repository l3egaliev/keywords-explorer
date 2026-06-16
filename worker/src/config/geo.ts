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

export function resolveGeoTarget(country: string): string {
  return GEO_TARGETS[country.toLowerCase()] ?? GEO_TARGETS.us;
}

export function resolveLanguageTarget(lang: string): string {
  return LANGUAGE_TARGETS[lang.toLowerCase()] ?? LANGUAGE_TARGETS.en;
}
