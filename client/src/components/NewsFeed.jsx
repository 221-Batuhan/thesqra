import { useState } from 'react'
import { ArrowUpRight, Clock3, Newspaper } from 'lucide-react'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'positive', label: 'Positive' },
  { key: 'neutral', label: 'Neutral' },
  { key: 'negative', label: 'Negative' },
]

const SENTIMENT_PRESENTATION = {
  positive: { label: 'Bullish', className: 'sentiment-positive' },
  neutral: { label: 'Neutral', className: 'sentiment-neutral' },
  negative: { label: 'Bearish', className: 'sentiment-negative' },
}

function normalizeSentiment(article) {
  const label = article.sentiment?.label
  return Object.hasOwn(SENTIMENT_PRESENTATION, label) ? label : 'neutral'
}

function formatPublishedAt(value) {
  const publishedAt = new Date(value)
  if (Number.isNaN(publishedAt.getTime())) return 'Time unavailable'

  const difference = Math.max(0, Date.now() - publishedAt.getTime())
  const minutes = Math.floor(difference / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

function formatConfidence(value) {
  const score = Number(value)
  if (!Number.isFinite(score)) return '—'
  return `${Math.round(Math.min(1, Math.max(0, score)) * 100)}%`
}

function NewsFeed({ articles = [] }) {
  const [activeFilter, setActiveFilter] = useState('all')
  const safeArticles = Array.isArray(articles) ? articles : []
  const counts = safeArticles.reduce(
    (result, article) => {
      result[normalizeSentiment(article)] += 1
      return result
    },
    { all: safeArticles.length, positive: 0, neutral: 0, negative: 0 },
  )
  const filteredArticles =
    activeFilter === 'all'
      ? safeArticles
      : safeArticles.filter((article) => normalizeSentiment(article) === activeFilter)

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-panel">
      <div className="flex flex-col gap-4 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <div className="grid size-8 shrink-0 place-items-center rounded-md border border-line bg-white/[0.025] text-muted">
            <Newspaper size={15} />
          </div>
          <div>
            <h2 className="text-sm font-medium text-primary">Latest coverage</h2>
            <p className="mt-0.5 text-[10px] text-muted">
              Recent headlines analyzed for sentiment
            </p>
          </div>
        </div>

        <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-line bg-black/20 p-1" role="group" aria-label="Filter articles by sentiment">
          {FILTERS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeFilter === key}
              onClick={() => setActiveFilter(key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-positive/50 ${
                activeFilter === key
                  ? 'bg-white/[0.09] text-primary'
                  : 'text-muted hover:bg-white/[0.04] hover:text-primary'
              }`}
            >
              {label}
              <span className="font-mono text-[9px] tabular-nums text-muted">
                {counts[key]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {filteredArticles.length > 0 ? (
        <ul className="divide-y divide-white/[0.06]">
          {filteredArticles.map((article, index) => {
            const sentiment = normalizeSentiment(article)
            const presentation = SENTIMENT_PRESENTATION[sentiment]

            return (
              <li
                key={`${article.url || article.title || 'article'}-${index}`}
                className="px-5 py-4 transition hover:bg-white/[0.02] sm:px-6"
              >
                <div className="flex items-start gap-3 sm:gap-5">
                  <div className="hidden w-6 shrink-0 pt-0.5 font-mono text-[10px] text-white/25 sm:block">
                    {String(index + 1).padStart(2, '0')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[10px] font-medium text-muted">
                        {article.source || 'Unknown source'}
                      </span>
                      <span className="size-0.5 rounded-full bg-white/25" />
                      <span className="inline-flex items-center gap-1 font-mono text-[9px] text-muted/80">
                        <Clock3 size={10} />
                        {formatPublishedAt(article.publishedAt)}
                      </span>
                    </div>
                    <a
                      href={article.url || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group mt-1.5 inline-flex items-start gap-1.5 text-[13px] leading-5 text-primary/90 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-positive/50 sm:text-sm"
                    >
                      <span>{article.title || 'Untitled article'}</span>
                      {article.url && (
                        <ArrowUpRight
                          size={13}
                          aria-hidden="true"
                          className="mt-1 shrink-0 text-muted opacity-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                        />
                      )}
                    </a>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5 pt-0.5 sm:flex-row sm:items-center sm:gap-3">
                    <span className={`sentiment-badge ${presentation.className}`}>
                      {presentation.label}
                    </span>
                    <span className="min-w-9 text-right font-mono text-[10px] tabular-nums text-muted">
                      {formatConfidence(article.sentiment?.score)}
                    </span>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="flex min-h-40 flex-col items-center justify-center px-6 py-10 text-center">
          <div className="grid size-9 place-items-center rounded-full border border-line text-muted">
            <Newspaper size={15} />
          </div>
          <p className="mt-3 text-xs font-medium text-primary">
            {activeFilter === 'all' ? 'No headlines available' : `No ${activeFilter} headlines`}
          </p>
          <p className="mt-1 text-[10px] text-muted">
            {activeFilter === 'all'
              ? 'Recent news will appear here when available.'
              : 'Try another sentiment filter to see more coverage.'}
          </p>
        </div>
      )}
    </section>
  )
}

export default NewsFeed
