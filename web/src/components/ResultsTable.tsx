import { useMemo, useState } from "react";
import type { KeywordResult, SearchIntent } from "../api";
import {
  COMPETITION_COLORS,
  COMPETITION_LABELS,
  formatCpc,
} from "../api";
import GlobalVolumePopover from "./GlobalVolumePopover";
import HeaderTooltip from "./HeaderTooltip";

interface Props {
  keywords: KeywordResult[];
  onExport: () => void;
  country: string;
  lang: string;
}

type SortKey =
  | "keyword"
  | "searchVolume"
  | "estMonthlyTraffic"
  | "trafficPotential"
  | "opportunityScore"
  | "competitionIndex"
  | "wordCount"
  | "intent"
  | "source";
type SortDir = "asc" | "desc";

const INTENT_LABELS: Record<SearchIntent, string> = {
  informational: "Info",
  commercial: "Commercial",
  transactional: "Trans.",
  navigational: "Nav.",
};

const INTENT_COLORS: Record<SearchIntent, string> = {
  informational: "bg-blue-500/15 text-blue-400",
  commercial: "bg-amber-500/15 text-amber-400",
  transactional: "bg-emerald-500/15 text-emerald-400",
  navigational: "bg-purple-500/15 text-purple-400",
};

const SOURCE_LABELS: Record<KeywordResult["source"], string> = {
  base: "Seed",
  alphabet: "Expand",
  question: "Question",
  trend: "Trend",
  planner: "Planner",
};

export default function ResultsTable({ keywords, onExport, country, lang }: Props) {
  const [filter, setFilter] = useState("");
  const [intentFilter, setIntentFilter] = useState<SearchIntent | "all">("all");
  const [volumeFilter, setVolumeFilter] = useState<"all" | "google_ads" | "estimated">("all");
  const [sortKey, setSortKey] = useState<SortKey>("estMonthlyTraffic");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const filtered = useMemo(() => {
    let list = keywords;
    if (filter) {
      const q = filter.toLowerCase();
      list = list.filter((k) => k.keyword.includes(q));
    }
    if (intentFilter !== "all") {
      list = list.filter((k) => k.intent === intentFilter);
    }
    if (volumeFilter !== "all") {
      list = list.filter((k) => k.volumeSource === volumeFilter);
    }
    return [...list].sort((a, b) => {
      const av = sortKey === "searchVolume" ? (a.searchVolume ?? a.estMonthlyTraffic) : a[sortKey];
      const bv = sortKey === "searchVolume" ? (b.searchVolume ?? b.estMonthlyTraffic) : b[sortKey];
      const cmp =
        typeof av === "string" && typeof bv === "string"
          ? av.localeCompare(bv)
          : (av as number) - (bv as number);
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [keywords, filter, intentFilter, volumeFilter, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "keyword" ? "asc" : "desc");
    }
  }

  function SortHeader({
    label,
    field,
    tooltip,
  }: {
    label: string;
    field: SortKey;
    tooltip?: string;
  }) {
    const active = sortKey === field;
    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => toggleSort(field)}
          className={`text-left text-xs uppercase tracking-wide font-medium hover:text-white transition-colors ${active ? "text-accent" : "text-gray-500"}`}
        >
          {label} {active ? (sortDir === "asc" ? "\u2191" : "\u2193") : ""}
        </button>
        {tooltip && <HeaderTooltip text={tooltip} />}
      </div>
    );
  }

  function StaticHeader({ label, tooltip }: { label: string; tooltip: string }) {
    return (
      <div className="flex items-center gap-1 text-xs uppercase tracking-wide text-gray-500 font-medium">
        <span>{label}</span>
        <HeaderTooltip text={tooltip} />
      </div>
    );
  }

  return (
    <div className="bg-surface-raised border border-surface-border rounded-2xl overflow-hidden">
      <div className="flex flex-wrap gap-3 items-center justify-between p-4 border-b border-surface-border">
        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={"\u0424\u0438\u043b\u044c\u0442\u0440..."}
            className="px-3 py-2 bg-surface border border-surface-border rounded-lg text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-accent w-48"
          />
          <select
            value={intentFilter}
            onChange={(e) => setIntentFilter(e.target.value as SearchIntent | "all")}
            className="px-3 py-2 bg-surface border border-surface-border rounded-lg text-sm text-gray-300 focus:outline-none focus:border-accent"
          >
            <option value="all">{"\u0412\u0441\u0435 \u0438\u043d\u0442\u0435\u043d\u0442\u044b"}</option>
            <option value="informational">Informational</option>
            <option value="commercial">Commercial</option>
            <option value="transactional">Transactional</option>
            <option value="navigational">Navigational</option>
          </select>
          <select
            value={volumeFilter}
            onChange={(e) => setVolumeFilter(e.target.value as typeof volumeFilter)}
            className="px-3 py-2 bg-surface border border-surface-border rounded-lg text-sm text-gray-300 focus:outline-none focus:border-accent"
          >
            <option value="all">{"\u0412\u0441\u0435 volume"}</option>
            <option value="google_ads">Google Ads only</option>
            <option value="estimated">{"\u041e\u0446\u0435\u043d\u043a\u0430 only"}</option>
          </select>
          <span className="text-sm text-gray-500">
            {filtered.length} / {keywords.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onExport}
          className="px-4 py-2 text-sm font-medium border border-surface-border rounded-lg hover:border-accent hover:text-accent transition-colors"
        >
          Export CSV
        </button>
      </div>

      <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-surface-raised z-10">
            <tr className="border-b border-surface-border">
              <th className="px-4 py-3 text-left">
                <SortHeader label="Keyword" field="keyword" />
              </th>
              <th className="px-4 py-3 text-left">
                <SortHeader
                  label="Volume"
                  field="searchVolume"
                  tooltip={"\u041c\u0435\u0441\u044f\u0447\u043d\u044b\u0439 \u043e\u0431\u044a\u0451\u043c \u043f\u043e\u0438\u0441\u043a\u0430. Est \u2014 \u043e\u0446\u0435\u043d\u043a\u0430, Ads \u2014 Google Keyword Planner."}
                />
              </th>
              <th className="px-4 py-3 text-left">
                <SortHeader
                  label="KD"
                  field="competitionIndex"
                  tooltip={"\u0421\u043b\u043e\u0436\u043d\u043e\u0441\u0442\u044c \u043a\u043b\u044e\u0447\u0430 (Keyword Difficulty) \u043f\u043e \u0438\u043d\u0434\u0435\u043a\u0441\u0443 \u043a\u043e\u043d\u043a\u0443\u0440\u0435\u043d\u0446\u0438\u0438 Google Ads, 0\u2013100."}
                />
              </th>
              <th className="px-4 py-3 text-left">
                <StaticHeader
                  label="CPC"
                  tooltip={"\u0421\u0442\u043e\u0438\u043c\u043e\u0441\u0442\u044c \u043a\u043b\u0438\u043a\u0430 \u0432 Google Ads (\u0434\u0438\u0430\u043f\u0430\u0437\u043e\u043d min\u2013max)."}
                />
              </th>
              <th className="px-4 py-3 text-left">
                <SortHeader
                  label="TP"
                  field="trafficPotential"
                  tooltip={"\u041e\u0442\u043d\u043e\u0441\u0438\u0442\u0435\u043b\u044c\u043d\u044b\u0439 \u043f\u043e\u0442\u0435\u043d\u0446\u0438\u0430\u043b \u0442\u0440\u0430\u0444\u0438\u043a\u0430 (0\u2013100) \u0441\u0440\u0435\u0434\u0438 \u0442\u0435\u043a\u0443\u0449\u0438\u0445 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442\u043e\u0432."}
                />
              </th>
              <th className="px-4 py-3 text-left">
                <SortHeader label="Intent" field="intent" />
              </th>
              <th className="px-4 py-3 text-left">
                <SortHeader label="Source" field="source" />
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr
                key={row.keyword}
                className="border-b border-surface-border/50 hover:bg-white/[0.02] transition-colors"
              >
                <td className="px-4 py-2.5 font-mono text-gray-200">{row.keyword}</td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <GlobalVolumePopover
                      keyword={row.keyword}
                      localVolume={row.searchVolume ?? row.estMonthlyTraffic}
                      country={country}
                      lang={lang}
                      volumeSource={row.volumeSource}
                    />
                    <VolumeBadge source={row.volumeSource} />
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  {row.competition ? (
                    <span
                      className={`text-xs font-medium ${COMPETITION_COLORS[row.competition]}`}
                      title={row.competitionIndex !== undefined ? `Index: ${row.competitionIndex}` : undefined}
                    >
                      {COMPETITION_LABELS[row.competition]}
                      {row.competitionIndex !== undefined && (
                        <span className="text-gray-500 ml-1">{row.competitionIndex}</span>
                      )}
                    </span>
                  ) : (
                    <span className="text-gray-600">{"\u2014"}</span>
                  )}
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-gray-400">
                  {formatCpc(row.cpcLow, row.cpcHigh)}
                </td>
                <td className="px-4 py-2.5">
                  <ScoreBar score={row.trafficPotential} />
                </td>
                <td className="px-4 py-2.5">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${INTENT_COLORS[row.intent]}`}
                  >
                    {INTENT_LABELS[row.intent]}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-gray-500 text-xs">{SOURCE_LABELS[row.source]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function VolumeBadge({ source }: { source: KeywordResult["volumeSource"] }) {
  if (source === "google_ads") {
    return (
      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/15 text-blue-400">
        Ads
      </span>
    );
  }
  return (
    <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-500/15 text-gray-500">
      Est
    </span>
  );
}

function ScoreBar({ score }: { score: number }) {
  const color = score >= 70 ? "bg-accent" : score >= 50 ? "bg-amber-500" : "bg-gray-600";
  return (
    <div className="flex items-center gap-2 min-w-[80px]">
      <div className="flex-1 h-1.5 bg-surface rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${score}%` }} />
      </div>
      <span className="font-mono text-xs text-gray-400 w-6">{score}</span>
    </div>
  );
}
