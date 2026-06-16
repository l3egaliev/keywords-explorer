import { useEffect, useRef, useState } from "react";
import { fetchGlobalVolume, formatTrafficVolume, type GlobalVolumeResponse } from "../api";

interface Props {
  keyword: string;
  localVolume: number;
  country: string;
  lang: string;
  volumeSource: "estimated" | "google_ads";
}

export default function GlobalVolumePopover({
  keyword,
  localVolume,
  country,
  lang,
  volumeSource,
}: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<GlobalVolumeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  useEffect(() => {
    if (!open || data || loading) return;

    setLoading(true);
    setError(null);
    fetchGlobalVolume({ keyword, country, lang, localVolume })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed"))
      .finally(() => setLoading(false));
  }, [open, data, loading, keyword, country, lang, localVolume]);

  return (
    <div className="relative inline-block" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="font-mono text-sm text-white hover:text-accent transition-colors underline decoration-dotted decoration-gray-600 underline-offset-2"
        title="Global search volume"
      >
        {formatTrafficVolume(localVolume)}
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-2 z-50 w-72 bg-[#1a1d24] border border-surface-border rounded-xl shadow-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm font-medium text-white">Global search volume</span>
            <span className="text-gray-600 text-xs">?</span>
          </div>

          {loading && <p className="text-sm text-gray-500">Загрузка...</p>}

          {error && <p className="text-sm text-red-400">{error}</p>}

          {data && !loading && (
            <>
              <div className="inline-block px-3 py-1.5 mb-4 border border-amber-500/40 rounded-lg">
                <span className="text-xl font-semibold text-white font-mono">
                  {formatTrafficVolume(data.globalVolume)}
                </span>
                <span className="text-xs text-gray-500 ml-2">
                  {data.volumeSource === "google_ads" ? "Ads" : "Est"}
                </span>
              </div>

              <div className="space-y-3">
                {data.countries.map((c) => (
                  <div key={c.code}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-gray-300">
                        {c.flag} {c.name}
                      </span>
                      <span className="font-mono text-gray-400">
                        {formatTrafficVolume(c.volume)}{" "}
                        <span className="text-gray-600">{c.share}%</span>
                      </span>
                    </div>
                    <div className="h-1 bg-surface rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500/70 rounded-full"
                        style={{ width: `${Math.min(100, c.share)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-[10px] text-gray-600 mt-3">
                Top 5 markets: US, FR, UK, BR, ES. Global extrapolated from their share.
              </p>
            </>
          )}

          {!data && !loading && !error && volumeSource === "estimated" && (
            <p className="text-xs text-gray-500">Оценка по топ-5 рынкам</p>
          )}
        </div>
      )}
    </div>
  );
}
