import { useEffect, useState } from "react";
import {
  downloadCsv,
  exploreKeywords,
  fetchPlannerStatus,
  type ExploreResponse,
} from "./api";
import SearchForm from "./components/SearchForm";
import StatsBar from "./components/StatsBar";
import ResultsTable from "./components/ResultsTable";

export default function App() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExploreResponse | null>(null);
  const [plannerConfigured, setPlannerConfigured] = useState(false);

  useEffect(() => {
    fetchPlannerStatus().then((s) => setPlannerConfigured(s.configured));
  }, []);

  async function handleSearch(params: {
    seed: string;
    country: string;
    lang: string;
    mode: "quick" | "full";
    planner: boolean;
  }) {
    setLoading(true);
    setError(null);
    try {
      const data = await exploreKeywords(params);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-surface-border bg-surface/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-accent/20 border border-accent/30 flex items-center justify-center">
              <span className="text-accent font-bold text-lg">K</span>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white leading-tight">Keyword Explorer</h1>
              <p className="text-xs text-gray-500">
                Autocomplete + Trends{plannerConfigured ? " + Keyword Planner" : ""} · $0/мес
              </p>
            </div>
          </div>
          {plannerConfigured ? (
            <span className="text-xs px-2.5 py-1 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/20">
              Planner подключён
            </span>
          ) : (
            <span className="text-xs text-gray-500 hidden sm:block">Planner не настроен</span>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 space-y-8">
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold text-white">Исследование ключевых слов</h2>
          <p className="text-gray-400 max-w-2xl">
            Google Autocomplete + Trends
            {plannerConfigured ? " + Keyword Planner (реальный search volume)" : ""}.
            Идеи ключевых слов, интент, competition, CPC и traffic potential.
          </p>
        </section>

        {!plannerConfigured && (
          <div className="px-4 py-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-sm text-amber-200/90">
            <strong>Keyword Planner не настроен.</strong> Сейчас volume — оценка. Для реального
            search volume подключи Google Ads API — инструкция в{" "}
            <code className="text-amber-300">docs/GOOGLE_ADS_SETUP.md</code>
          </div>
        )}

        <SearchForm
          onSearch={handleSearch}
          loading={loading}
          plannerConfigured={plannerConfigured}
        />

        {loading && (
          <div className="flex items-center gap-3 text-gray-400 py-8">
            <Spinner />
            <span>
              Собираем ключевые слова
              {plannerConfigured ? " и запрашиваем volume из Keyword Planner..." : "..."}
            </span>
          </div>
        )}

        {error && (
          <div className="px-4 py-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
            {error}
          </div>
        )}

        {result && !loading && (
          <div className="space-y-6">
            {result.planner.error && (
              <div className="px-4 py-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
                Keyword Planner: {result.planner.error}
              </div>
            )}

            {result.planner.enabled && (
              <div className="px-4 py-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-sm text-blue-300">
                Keyword Planner: {result.planner.keywordsWithVolume} ключей с реальным search
                volume
              </div>
            )}

            <StatsBar
              keywords={result.keywords}
              related={result.relatedQueries}
              rising={result.risingQueries}
              totalTrafficPotential={result.totalTrafficPotential}
              plannerVolumeCount={result.planner.keywordsWithVolume}
            />

            {(result.risingQueries.length > 0 || result.relatedQueries.length > 0) && (
              <div className="grid md:grid-cols-2 gap-4">
                {result.risingQueries.length > 0 && (
                  <QueryList title="Rising queries" items={result.risingQueries} accent />
                )}
                {result.relatedQueries.length > 0 && (
                  <QueryList title="Related queries" items={result.relatedQueries} />
                )}
              </div>
            )}

            <ResultsTable
              keywords={result.keywords}
              country={result.country}
              lang={result.language}
              onExport={() => downloadCsv(result.keywords, result.seed)}
            />

            <p className="text-xs text-gray-600 text-center">
              Обновлено {new Date(result.fetchedAt).toLocaleString()} ·{" "}
              {result.country.toUpperCase()} / {result.language}
            </p>
          </div>
        )}

        {!result && !loading && !error && (
          <div className="grid md:grid-cols-3 gap-4 pt-4">
            <FeatureCard
              title="Autocomplete expansion"
              desc="A–Z расширение + question modifiers (how, what, best...)"
            />
            <FeatureCard
              title="Keyword Planner"
              desc="Реальный search volume, competition index и CPC из Google Ads API"
            />
            <FeatureCard
              title="Traffic potential"
              desc="Месячный трафик: Google Ads volume или оценка по Trends"
            />
          </div>
        )}
      </main>
    </div>
  );
}

function FeatureCard({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="p-5 bg-surface-raised border border-surface-border rounded-xl">
      <h3 className="font-medium text-white mb-2">{title}</h3>
      <p className="text-sm text-gray-500">{desc}</p>
    </div>
  );
}

function QueryList({
  title,
  items,
  accent,
}: {
  title: string;
  items: string[];
  accent?: boolean;
}) {
  return (
    <div className="p-4 bg-surface-raised border border-surface-border rounded-xl">
      <h3 className={`text-sm font-medium mb-3 ${accent ? "text-accent" : "text-gray-300"}`}>
        {title}
      </h3>
      <div className="flex flex-wrap gap-2">
        {items.slice(0, 12).map((q) => (
          <span
            key={q}
            className="px-2.5 py-1 bg-surface border border-surface-border rounded-md text-xs font-mono text-gray-400"
          >
            {q}
          </span>
        ))}
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin h-5 w-5 text-accent" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}
