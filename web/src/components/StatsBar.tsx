import type { KeywordResult } from "../api";
import { formatTrafficVolume } from "../api";

interface Props {
  keywords: KeywordResult[];
  related: string[];
  rising: string[];
  totalTrafficPotential: number;
  plannerVolumeCount: number;
}

export default function StatsBar({
  keywords,
  related,
  rising,
  totalTrafficPotential,
  plannerVolumeCount,
}: Props) {
  const intents = keywords.reduce(
    (acc, k) => {
      acc[k.intent] = (acc[k.intent] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const avgScore =
    keywords.length > 0
      ? Math.round(keywords.reduce((s, k) => s + k.opportunityScore, 0) / keywords.length)
      : 0;

  const longTail = keywords.filter((k) => k.wordCount >= 3).length;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
      <StatCard label="Ключевых слов" value={keywords.length.toString()} />
      <StatCard
        label="Traffic potential"
        value={`${formatTrafficVolume(totalTrafficPotential)}/mo`}
        accent
      />
      {plannerVolumeCount > 0 && (
        <StatCard label="Google Ads volume" value={plannerVolumeCount.toString()} accent />
      )}
      <StatCard label="Long-tail (3+ слов)" value={longTail.toString()} />
      <StatCard label="Средний score" value={avgScore.toString()} accent />
      <StatCard label="Informational" value={(intents.informational ?? 0).toString()} />
      <StatCard label="Commercial" value={(intents.commercial ?? 0).toString()} />
      <StatCard label="Trending" value={(related.length + rising.length).toString()} />
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="px-4 py-3 bg-surface-raised border border-surface-border rounded-xl">
      <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">{label}</div>
      <div className={`text-2xl font-semibold font-mono ${accent ? "text-accent" : "text-white"}`}>
        {value}
      </div>
    </div>
  );
}
