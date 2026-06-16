import { useState } from "react";

interface Props {
  onSearch: (params: {
    seed: string;
    country: string;
    lang: string;
    mode: "quick" | "full";
    planner: boolean;
  }) => void;
  loading: boolean;
  plannerConfigured: boolean;
}

const COUNTRIES = [
  { code: "us", label: "🇺🇸 США" },
  { code: "ru", label: "🇷🇺 Россия" },
  { code: "gb", label: "🇬🇧 UK" },
  { code: "de", label: "🇩🇪 Германия" },
  { code: "fr", label: "🇫🇷 Франция" },
  { code: "es", label: "🇪🇸 Испания" },
  { code: "br", label: "🇧🇷 Бразилия" },
  { code: "in", label: "🇮🇳 Индия" },
];

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "ru", label: "Русский" },
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
  { code: "pt", label: "Português" },
];

export default function SearchForm({ onSearch, loading, plannerConfigured }: Props) {
  const [seed, setSeed] = useState("");
  const [country, setCountry] = useState("us");
  const [lang, setLang] = useState("en");
  const [mode, setMode] = useState<"quick" | "full">("quick");
  const [planner, setPlanner] = useState(true);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!seed.trim() || loading) return;
    onSearch({ seed: seed.trim(), country, lang, mode, planner: plannerConfigured && planner });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <input
            type="text"
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            placeholder="Введите ключевое слово, например: seo tools"
            className="w-full px-4 py-3.5 bg-surface-raised border border-surface-border rounded-xl text-white placeholder:text-gray-500 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30 transition-all"
            autoFocus
          />
        </div>
        <button
          type="submit"
          disabled={loading || !seed.trim()}
          className="px-8 py-3.5 bg-accent hover:bg-accent-dim disabled:opacity-50 disabled:cursor-not-allowed text-black font-semibold rounded-xl transition-colors shrink-0"
        >
          {loading ? "Поиск..." : "Исследовать"}
        </button>
      </div>

      <div className="flex flex-wrap gap-3 items-center text-sm">
        <select
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className="px-3 py-2 bg-surface-raised border border-surface-border rounded-lg text-gray-300 focus:outline-none focus:border-accent"
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          className="px-3 py-2 bg-surface-raised border border-surface-border rounded-lg text-gray-300 focus:outline-none focus:border-accent"
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>

        <div className="flex rounded-lg overflow-hidden border border-surface-border">
          <button
            type="button"
            onClick={() => setMode("quick")}
            className={`px-4 py-2 transition-colors ${mode === "quick" ? "bg-accent/20 text-accent" : "bg-surface-raised text-gray-400 hover:text-gray-200"}`}
          >
            Быстро (~30 сек)
          </button>
          <button
            type="button"
            onClick={() => setMode("full")}
            className={`px-4 py-2 transition-colors ${mode === "full" ? "bg-accent/20 text-accent" : "bg-surface-raised text-gray-400 hover:text-gray-200"}`}
          >
            Полный (~2 мин)
          </button>
        </div>

        {plannerConfigured && (
          <label className="flex items-center gap-2 px-3 py-2 bg-surface-raised border border-surface-border rounded-lg cursor-pointer select-none">
            <input
              type="checkbox"
              checked={planner}
              onChange={(e) => setPlanner(e.target.checked)}
              className="accent-emerald-500"
            />
            <span className="text-gray-300">Keyword Planner</span>
          </label>
        )}
      </div>
    </form>
  );
}
