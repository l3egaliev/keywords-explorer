const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export interface TrendsData {
  interest: number;
  relatedQueries: string[];
  risingQueries: string[];
}

function stripTrendsPrefix(text: string): string {
  return text.replace(/^\)\]\}',?\n?/, "");
}

export async function fetchTrends(keyword: string, geo = "US"): Promise<TrendsData> {
  const empty: TrendsData = { interest: 0, relatedQueries: [], risingQueries: [] };

  try {
    const req = {
      comparisonItem: [{ keyword, geo, time: "today 3-m" }],
      category: 0,
      property: "",
    };

    const exploreUrl = new URL("https://trends.google.com/trends/api/explore");
    exploreUrl.searchParams.set("hl", "en-US");
    exploreUrl.searchParams.set("tz", "0");
    exploreUrl.searchParams.set("req", JSON.stringify(req));

    const exploreRes = await fetch(exploreUrl.toString(), {
      headers: { "User-Agent": USER_AGENT },
    });

    if (!exploreRes.ok) return empty;

    const exploreJson = JSON.parse(stripTrendsPrefix(await exploreRes.text())) as {
      widgets?: Array<{ id?: string; request?: Record<string, unknown>; token?: string }>;
    };

    const widgets = exploreJson.widgets ?? [];
    let interest = 0;
    const relatedQueries: string[] = [];
    const risingQueries: string[] = [];

    const timelineWidget = widgets.find((w) => w.id === "TIMESERIES");
    if (timelineWidget?.token && timelineWidget.request) {
      interest = await fetchTimelineInterest(timelineWidget.request, timelineWidget.token);
    }

    const relatedWidget = widgets.find((w) => w.id === "RELATED_QUERIES");
    if (relatedWidget?.token && relatedWidget.request) {
      const related = await fetchRelatedQueries(relatedWidget.request, relatedWidget.token);
      relatedQueries.push(...related.top);
      risingQueries.push(...related.rising);
    }

    return { interest, relatedQueries, risingQueries };
  } catch {
    return empty;
  }
}

async function fetchTimelineInterest(
  request: Record<string, unknown>,
  token: string,
): Promise<number> {
  const url = new URL("https://trends.google.com/trends/api/widgetdata/multiline");
  url.searchParams.set("hl", "en-US");
  url.searchParams.set("tz", "0");
  url.searchParams.set("req", JSON.stringify(request));
  url.searchParams.set("token", token);

  const res = await fetch(url.toString(), { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) return 0;

  const json = JSON.parse(stripTrendsPrefix(await res.text())) as {
    default?: { timelineData?: Array<{ value?: number[] }> };
  };

  const points = json.default?.timelineData ?? [];
  const values = points.flatMap((p) => p.value ?? []).filter((v) => v > 0);
  if (values.length === 0) return 0;
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}

async function fetchRelatedQueries(
  request: Record<string, unknown>,
  token: string,
): Promise<{ top: string[]; rising: string[] }> {
  const url = new URL("https://trends.google.com/trends/api/widgetdata/relatedsearches");
  url.searchParams.set("hl", "en-US");
  url.searchParams.set("tz", "0");
  url.searchParams.set("req", JSON.stringify(request));
  url.searchParams.set("token", token);

  const res = await fetch(url.toString(), { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) return { top: [], rising: [] };

  const json = JSON.parse(stripTrendsPrefix(await res.text())) as {
    default?: {
      rankedList?: Array<{
        rankedKeyword?: Array<{ query?: string; value?: number }>;
      }>;
    };
  };

  const lists = json.default?.rankedList ?? [];
  const top = lists[0]?.rankedKeyword?.map((k) => k.query).filter(Boolean) as string[] ?? [];
  const rising =
    lists[1]?.rankedKeyword?.map((k) => k.query).filter(Boolean) as string[] ?? [];

  return { top, rising };
}

export function countryToGeo(country: string): string {
  return country.toUpperCase();
}
