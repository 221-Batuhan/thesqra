import { useEffect, useState } from 'react'
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

const SENTIMENT_COLORS = {
  positive: '#10b981',
  negative: '#ef4444',
  neutral: '#71717a',
}

function getSentimentLabel(score) {
  if (score > 0) return 'positive'
  if (score < 0) return 'negative'
  return 'neutral'
}

function formatAxisTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function formatExactTimestamp(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString()
}

function SentimentTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null

  const point = payload[0]?.payload
  if (!point) return null

  const rawScore = Number(point.sentimentScore)
  const score = Number.isFinite(rawScore) ? Math.min(1, Math.max(-1, rawScore)) : 0
  const sentiment = getSentimentLabel(score)

  return (
    <div className="sentiment-chart-tooltip">
      <p className="font-mono text-[9px] text-muted">
        {formatExactTimestamp(point.time ?? label)}
      </p>
      <div className="mt-2 flex items-center justify-between gap-5">
        <span className="text-[10px] text-muted">Price</span>
        <span className="font-mono text-xs font-medium tabular-nums text-primary">
          {Number(point.price).toLocaleString('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 2,
          })}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-5">
        <span className="text-[10px] text-muted">Sentiment</span>
        <span
          className="font-mono text-[10px] font-medium tabular-nums"
          style={{ color: SENTIMENT_COLORS[sentiment] }}
        >
          {sentiment} {score > 0 ? '+' : ''}{score.toFixed(2)}
        </span>
      </div>
    </div>
  )
}

function SentimentChart({ data, symbol, compareSymbols = [] }) {
  const [comparisonSymbol, setComparisonSymbol] = useState('')
  const [comparisonData, setComparisonData] = useState(null)
  const [comparisonError, setComparisonError] = useState('')

  useEffect(() => {
    if (!comparisonSymbol || comparisonSymbol === symbol) {
      return undefined
    }

    const controller = new AbortController()

    async function loadComparison() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/terminal/${encodeURIComponent(comparisonSymbol)}`,
          { signal: controller.signal },
        )
        const payload = await response.json()

        if (!response.ok) {
          throw new Error(payload.error || `Unable to load ${comparisonSymbol}.`)
        }
        if (!Array.isArray(payload.chartData)) {
          throw new Error(`Comparison history for ${comparisonSymbol} is unavailable.`)
        }

        setComparisonData({ symbol: comparisonSymbol, chartData: payload.chartData })
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setComparisonError({
            symbol: comparisonSymbol,
            message: requestError.message || `Unable to load ${comparisonSymbol}.`,
          })
        }
      }
    }

    loadComparison()
    return () => controller.abort()
  }, [comparisonSymbol, symbol])

  const chartData = Array.isArray(data)
    ? data.map((point) => {
        const score = Number(point.sentimentScore)
        return {
          ...point,
          price: Number(point.price),
          sentimentScore: Number.isFinite(score) ? Math.min(1, Math.max(-1, score)) : 0,
        }
      })
    : []
  const activeComparisonData =
    comparisonData?.symbol === comparisonSymbol ? comparisonData.chartData : null
  const comparisonPoints = Array.isArray(activeComparisonData) ? activeComparisonData : []
  const combinedChartData = chartData.map((point, index) => {
    const score = Number(comparisonPoints[index]?.sentimentScore)
    return {
      ...point,
      compareSentimentScore: Number.isFinite(score) ? Math.min(1, Math.max(-1, score)) : null,
    }
  })
  const availableComparisons = compareSymbols.filter((ticker) => ticker !== symbol)

  return (
    <section className="min-w-0 rounded-xl border border-line bg-panel p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Market signal
          </p>
          <h2 className="mt-1 text-sm font-medium text-primary">
            {symbol} <span className="font-normal text-muted">price &amp; sentiment</span>
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-muted">
          <label className="inline-flex items-center gap-2">
            <span>Compare</span>
            <select
              value={comparisonSymbol}
              onChange={(event) => {
                setComparisonSymbol(event.target.value)
                setComparisonData(null)
                setComparisonError('')
              }}
              className="max-w-24 rounded-md border border-line bg-[#111113] px-2 py-1 font-mono text-[10px] text-primary outline-none focus:border-positive/50 focus:ring-1 focus:ring-positive/20"
              aria-label="Compare sentiment with another ticker"
            >
              <option value="">None</option>
              {availableComparisons.map((ticker) => (
                <option key={ticker} value={ticker}>{ticker}</option>
              ))}
            </select>
          </label>
          <span className="inline-flex items-center gap-2">
            <span className="h-px w-4 bg-zinc-200" />
            Price
          </span>
          {comparisonSymbol && (
            <span className="inline-flex items-center gap-2">
              <span className="h-px w-4 border-t border-dashed border-sky-400" />
              {comparisonSymbol} sentiment
            </span>
          )}
          <span className="inline-flex items-center gap-2">
            <span className="size-2 rounded-[2px] bg-positive/70" />
            Positive
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="size-2 rounded-[2px] bg-negative/70" />
            Negative
          </span>
        </div>
      </div>

      {comparisonError?.symbol === comparisonSymbol && (
        <p className="mb-2 text-[10px] text-negative" role="status">
          {comparisonError.message}
        </p>
      )}
      {comparisonSymbol && !activeComparisonData && !comparisonError && (
        <p className="mb-2 text-[10px] text-muted" role="status">
          Loading {comparisonSymbol} comparison…
        </p>
      )}

      <div className="h-[270px] w-full sm:h-[320px]">
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={combinedChartData} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
              <CartesianGrid
                stroke="rgba(255,255,255,0.06)"
                vertical={false}
                strokeDasharray="3 5"
              />
              <XAxis
                dataKey="time"
                tickFormatter={formatAxisTime}
                axisLine={false}
                tickLine={false}
                minTickGap={28}
                tick={{ fill: '#71717a', fontSize: 9, fontFamily: 'JetBrains Mono, monospace' }}
                dy={10}
              />
              <YAxis
                yAxisId="price"
                orientation="left"
                domain={['auto', 'auto']}
                axisLine={false}
                tickLine={false}
                width={58}
                tickFormatter={(value) => `$${Number(value).toFixed(0)}`}
                tick={{ fill: '#a1a1aa', fontSize: 9, fontFamily: 'JetBrains Mono, monospace' }}
              />
              <YAxis
                yAxisId="sentiment"
                orientation="right"
                domain={[-1, 1]}
                ticks={[-1, 0, 1]}
                axisLine={false}
                tickLine={false}
                width={34}
                tickFormatter={(value) => (value > 0 ? `+${value}` : String(value))}
                tick={{ fill: '#71717a', fontSize: 9, fontFamily: 'JetBrains Mono, monospace' }}
              />
              <Tooltip content={<SentimentTooltip />} />
              <Bar
                yAxisId="sentiment"
                dataKey="sentimentScore"
                barSize={9}
                isAnimationActive={false}
              >
                {chartData.map((point, index) => {
                  const sentiment = getSentimentLabel(point.sentimentScore)
                  return (
                    <Cell
                      key={`sentiment-${point.time}-${index}`}
                      fill={SENTIMENT_COLORS[sentiment]}
                      fillOpacity={sentiment === 'neutral' ? 0.28 : 0.48}
                    />
                  )
                })}
              </Bar>
              <Line
                yAxisId="price"
                type="monotone"
                dataKey="price"
                stroke="#e4e4e7"
                strokeWidth={1.8}
                dot={false}
                activeDot={{ r: 3, strokeWidth: 0, fill: '#fafafa' }}
                isAnimationActive={false}
              />
              {comparisonSymbol && activeComparisonData && (
                <Line
                  yAxisId="sentiment"
                  type="monotone"
                  dataKey="compareSentimentScore"
                  name={`${comparisonSymbol} sentiment`}
                  stroke="#38bdf8"
                  strokeWidth={1.8}
                  strokeDasharray="4 3"
                  dot={false}
                  activeDot={{ r: 3, strokeWidth: 0, fill: '#38bdf8' }}
                  isAnimationActive={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="grid h-full place-items-center text-xs text-muted">
            Price and sentiment history are not available for this symbol.
          </div>
        )}
      </div>
    </section>
  )
}

export default SentimentChart
