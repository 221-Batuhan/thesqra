import { ArrowDownRight, ArrowUpRight, Minus, Newspaper, TrendingUp } from 'lucide-react'

const sentimentLabels = {
  positive: 'Bullish',
  neutral: 'Neutral',
  negative: 'Bearish',
}

function MetricCards({
  price,
  changePercent,
  articles,
  sentimentBreakdown,
  sentimentScore,
  priceFlash,
  priceFlashKey,
}) {
  const priceChange = Number(changePercent) || 0
  const sentiment =
    sentimentScore > 5 ? 'positive' : sentimentScore < -5 ? 'negative' : 'neutral'
  const articleCount = articles.length
  const changeColor =
    priceChange > 0 ? 'text-positive' : priceChange < 0 ? 'text-negative' : 'text-muted'
  const ChangeIcon =
    priceChange > 0 ? ArrowUpRight : priceChange < 0 ? ArrowDownRight : Minus

  const breakdown = [
    { key: 'positive', label: 'Bullish', color: 'bg-positive', textColor: 'text-positive' },
    { key: 'neutral', label: 'Neutral', color: 'bg-neutral', textColor: 'text-muted' },
    { key: 'negative', label: 'Bearish', color: 'bg-negative', textColor: 'text-negative' },
  ]

  return (
    <section className="grid gap-3 md:grid-cols-3" aria-label="Market metrics">
      <article className="rounded-xl border border-line bg-panel p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Current price
          </p>
          <TrendingUp size={15} className="text-muted/70" />
        </div>
        <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span
            key={priceFlashKey ?? 'price'}
            className={`font-mono text-[27px] font-medium leading-none tracking-[-0.06em] text-primary tabular-nums ${
              priceFlash ? `price-tick-flash-${priceFlash}` : ''
            }`}
          >
            {Number(price).toLocaleString('en-US', {
              style: 'currency',
              currency: 'USD',
              minimumFractionDigits: 2,
            })}
          </span>
          <span className={`inline-flex items-center font-mono text-xs tabular-nums ${changeColor}`}>
            <ChangeIcon size={14} />
            {priceChange > 0 ? '+' : ''}{priceChange.toFixed(2)}%
          </span>
        </div>
        <p className="mt-3 text-[10px] text-muted">Latest reported market quote</p>
      </article>

      <article className="rounded-xl border border-line bg-panel p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Aggregate sentiment
          </p>
          <span className={`sentiment-badge sentiment-${sentiment}`}>
            {sentimentLabels[sentiment]}
          </span>
        </div>
        <div className="mt-5 flex items-baseline gap-2">
          <span className="font-mono text-[27px] font-medium leading-none tracking-[-0.06em] text-primary tabular-nums">
            {sentimentScore > 0 ? '+' : ''}{sentimentScore}
          </span>
          <span className="font-mono text-[10px] text-muted">/ 100</span>
        </div>
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className={`h-full rounded-full ${
              sentiment === 'positive'
                ? 'bg-positive'
                : sentiment === 'negative'
                  ? 'bg-negative'
                  : 'bg-neutral'
            }`}
            style={{
              width: `${Math.max(3, Math.abs(sentimentScore) / 2)}%`,
              marginLeft: sentimentScore < 0 ? `${50 + sentimentScore / 2}%` : '50%',
            }}
          />
        </div>
        <div className="mt-1 flex justify-between font-mono text-[9px] text-muted">
          <span>-100</span>
          <span>+100</span>
        </div>
      </article>

      <article className="rounded-xl border border-line bg-panel p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            News coverage
          </p>
          <Newspaper size={15} className="text-muted/70" />
        </div>
        <div className="mt-5 flex items-baseline gap-2">
          <span className="font-mono text-[27px] font-medium leading-none tracking-[-0.06em] text-primary tabular-nums">
            {articleCount}
          </span>
          <span className="text-xs text-muted">articles analyzed</span>
        </div>
        <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          {breakdown.map(({ key, color }) => {
            const count = Number(sentimentBreakdown?.[key]) || 0
            const width = articleCount > 0 ? (count / articleCount) * 100 : 0
            return <span key={key} className={color} style={{ width: `${width}%` }} />
          })}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          {breakdown.map(({ key, label, textColor }) => (
            <span key={key} className={`text-[9px] ${textColor}`}>
              {label} <span className="font-mono tabular-nums">{Number(sentimentBreakdown?.[key]) || 0}</span>
            </span>
          ))}
        </div>
      </article>
    </section>
  )
}

export default MetricCards
