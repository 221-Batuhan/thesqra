import { useEffect, useState } from 'react'

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')
const REFRESH_INTERVAL_MS = 5 * 60 * 1000

const SENTIMENT_STYLES = {
  positive: {
    label: 'Bullish',
    className: 'border-positive/20 bg-positive/[0.05] text-positive',
    dot: '#10B981',
  },
  neutral: {
    label: 'Neutral',
    className: 'border-white/[0.08] bg-white/[0.025] text-muted',
    dot: '#71717A',
  },
  negative: {
    label: 'Bearish',
    className: 'border-negative/20 bg-negative/[0.05] text-negative',
    dot: '#EF4444',
  },
}

function WatchlistHeatmap({ symbols, activeSymbol, onSelectTicker }) {
  const [summaries, setSummaries] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const query = symbols.map(encodeURIComponent).join(',')

    async function loadWatchlist() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/watchlist?symbols=${query}`, {
          signal: controller.signal,
        })
        const payload = await response.json()

        if (!response.ok) {
          throw new Error(payload.error || 'Unable to load watchlist.')
        }
        if (!Array.isArray(payload)) {
          throw new Error('The watchlist response was invalid.')
        }

        setSummaries(payload)
        setError('')
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setError(requestError.message || 'Unable to load watchlist.')
        }
      }
    }

    loadWatchlist()
    const intervalId = window.setInterval(loadWatchlist, REFRESH_INTERVAL_MS)

    return () => {
      controller.abort()
      window.clearInterval(intervalId)
    }
  }, [symbols])

  return (
    <section
      className="border-b border-line bg-terminal"
      aria-label="Multi-ticker sentiment heatmap"
    >
      <div className="mx-auto flex w-full max-w-[1440px] items-center gap-3 overflow-x-auto px-4 py-3 sm:px-6 lg:px-10">
        <div className="hidden shrink-0 pr-1 text-[9px] font-semibold uppercase tracking-[0.15em] text-muted sm:block">
          Heatmap
        </div>
        {summaries.length > 0 ? (
          <div className="flex min-w-0 flex-1 gap-2">
            {summaries.map((summary) => {
              const sentiment =
                SENTIMENT_STYLES[summary.aggregateSentiment] ?? SENTIMENT_STYLES.neutral
              const change = Number(summary.changePercent)
              const validChange = Number.isFinite(change)

              return (
                <button
                  key={summary.symbol}
                  type="button"
                  onClick={() => onSelectTicker(summary.symbol)}
                  aria-pressed={activeSymbol === summary.symbol}
                  className={`min-w-[118px] flex-1 rounded-lg border px-3 py-2 text-left transition hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-positive/50 ${
                    activeSymbol === summary.symbol
                      ? 'border-white/20 bg-white/[0.05]'
                      : 'border-line bg-panel'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-primary">
                      {summary.symbol}
                    </span>
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        !validChange || change === 0
                          ? 'text-muted'
                          : change > 0
                            ? 'text-positive'
                            : 'text-negative'
                      }`}
                    >
                      {validChange ? `${change > 0 ? '+' : ''}${change.toFixed(2)}%` : '—'}
                    </span>
                  </div>
                  <div
                    className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full border px-1.5 py-0.5 text-[8px] font-medium uppercase tracking-[0.08em] ${sentiment.className}`}
                  >
                    <span
                      className="size-1 rounded-full"
                      style={{ backgroundColor: sentiment.dot }}
                      aria-hidden="true"
                    />
                    {sentiment.label}
                  </div>
                </button>
              )
            })}
          </div>
        ) : (
          <span className="py-2 text-[10px] text-muted" role={error ? 'alert' : 'status'}>
            {error || 'Loading watchlist…'}
          </span>
        )}
        {error && summaries.length > 0 && (
          <span className="shrink-0 text-[9px] text-amber-300" role="status" title={error}>
            Refresh issue
          </span>
        )}
      </div>
    </section>
  )
}

export default WatchlistHeatmap
