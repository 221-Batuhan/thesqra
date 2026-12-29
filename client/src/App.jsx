import { lazy, Suspense, useEffect, useState } from 'react'
import { Activity, RefreshCw } from 'lucide-react'
import Header from './components/Header.jsx'
import MetricCards from './components/MetricCards.jsx'
import NewsFeed from './components/NewsFeed.jsx'
import SkeletonLoader from './components/SkeletonLoader.jsx'
import './App.css'

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')
const SentimentChartView = lazy(() => import('./components/SentimentChart.jsx'))

function getSentimentScore(articles = []) {
  if (articles.length === 0) return 0

  const total = articles.reduce((sum, article) => {
    const confidence = Number(article.sentiment?.score)
    if (!Number.isFinite(confidence)) return sum
    const normalized = Math.min(1, Math.max(0, confidence))

    if (article.sentiment?.label === 'positive') return sum + normalized
    if (article.sentiment?.label === 'negative') return sum - normalized
    return sum
  }, 0)

  return Math.round((total / articles.length) * 100)
}

function App() {
  const [symbol, setSymbol] = useState('AAPL')
  const [requestId, setRequestId] = useState(0)
  const [terminal, setTerminal] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadTerminal() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/terminal/${encodeURIComponent(symbol)}`,
          { signal: controller.signal },
        )
        const payload = await response.json()

        if (!response.ok) {
          throw new Error(payload.error || 'Unable to load market data.')
        }

        setTerminal(payload)
        setError('')
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setTerminal(null)
          setError(requestError.message || 'Unable to connect to the thesqra API.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadTerminal()
    return () => controller.abort()
  }, [symbol, requestId])

  function selectTicker(nextSymbol) {
    const normalized = nextSymbol.trim().toUpperCase()
    if (!normalized || (normalized === symbol && !error)) return

    setSymbol(normalized)
    setLoading(true)
    setError('')
    setTerminal(null)
  }

  function retryRequest() {
    setLoading(true)
    setError('')
    setRequestId((current) => current + 1)
  }

  const sentimentScore = getSentimentScore(terminal?.articles)

  return (
    <div className="min-h-screen bg-terminal text-primary">
      <Header
        symbol={symbol}
        isDemoData={terminal?.isDemoData ?? true}
        onSelectTicker={selectTicker}
      />

      <main className="mx-auto w-full max-w-[1440px] px-4 pb-12 pt-8 sm:px-6 lg:px-10 lg:pt-10">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
              <Activity size={13} className="text-positive" />
              Market intelligence
              <span className="text-white/20">/</span>
              US equities
            </div>
            <h1 className="text-2xl font-semibold tracking-[-0.04em] text-primary sm:text-3xl">
              {symbol}{' '}
              <span className="ml-3 text-base font-normal tracking-normal text-muted">
                Financial overview
              </span>
            </h1>
          </div>
          <div className="font-mono text-[11px] tabular-nums text-muted">
            {new Intl.DateTimeFormat('en-US', {
              month: 'short',
              day: '2-digit',
              year: 'numeric',
              timeZone: 'UTC',
            }).format(new Date())}
            <span className="mx-2 text-white/20">·</span>
            UTC
          </div>
        </div>

        {loading ? (
          <SkeletonLoader />
        ) : error ? (
          <section className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-line bg-panel px-6 text-center">
            <div className="mb-4 grid size-11 place-items-center rounded-full border border-negative/20 bg-negative/10 text-negative">
              <Activity size={19} />
            </div>
            <h2 className="text-base font-medium text-primary">Market data unavailable</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted">{error}</p>
            <button
              type="button"
              onClick={retryRequest}
              className="mt-5 inline-flex items-center gap-2 rounded-md border border-line px-3.5 py-2 text-xs font-medium text-primary transition hover:border-white/20 hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-positive/60"
            >
              <RefreshCw size={13} />
              Try again
            </button>
          </section>
        ) : terminal ? (
          <div className="space-y-5">
            <MetricCards
              price={terminal.price}
              changePercent={terminal.changePercent}
              articles={terminal.articles}
              sentimentBreakdown={terminal.sentimentBreakdown}
              sentimentScore={sentimentScore}
            />

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(280px,0.8fr)]">
              <Suspense
                fallback={
                  <div
                    className="h-[340px] animate-pulse rounded-xl border border-line bg-panel sm:h-[390px]"
                    aria-label="Loading sentiment chart"
                  />
                }
              >
                <SentimentChartView data={terminal.chartData} symbol={symbol} />
              </Suspense>
              <SignalComposition
                score={sentimentScore}
                breakdown={terminal.sentimentBreakdown}
                articleCount={terminal.articles.length}
              />
            </div>

            <NewsFeed articles={terminal.articles} />
          </div>
        ) : null}
      </main>

      <footer className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-4 text-[10px] text-muted sm:px-6 lg:px-10">
        <span>THESQRA TERMINAL <span className="text-white/20">·</span> MARKET DATA FOR RESEARCH</span>
        <span className="font-mono">NOT INVESTMENT ADVICE</span>
      </footer>
    </div>
  )
}

function SignalComposition({ score, breakdown = {}, articleCount }) {
  const sentiment = score > 5 ? 'positive' : score < -5 ? 'negative' : 'neutral'
  const labels = [
    { key: 'positive', label: 'Positive', color: 'bg-positive' },
    { key: 'neutral', label: 'Neutral', color: 'bg-neutral' },
    { key: 'negative', label: 'Negative', color: 'bg-negative' },
  ]

  return (
    <section className="rounded-xl border border-line bg-panel p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
            Signal composition
          </p>
          <h2 className="mt-1 text-sm font-medium text-primary">Headline sentiment</h2>
        </div>
        <span className={`sentiment-badge sentiment-${sentiment}`}>
          {sentiment}
        </span>
      </div>

      <div className="mt-7 flex items-baseline gap-2">
        <span className="font-mono text-4xl font-medium tracking-[-0.06em] text-primary tabular-nums">
          {score > 0 ? '+' : ''}{score}
        </span>
        <span className="font-mono text-xs text-muted">/ 100</span>
      </div>
      <div className="sentiment-scale mt-5" aria-label={`Sentiment score ${score} out of 100`}>
        <span className="sentiment-scale-center" />
        <span
          className={`sentiment-scale-marker sentiment-scale-${sentiment}`}
          style={{ left: `${(score + 100) / 2}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between font-mono text-[9px] text-muted">
        <span>-100</span>
        <span>0</span>
        <span>+100</span>
      </div>

      <div className="my-6 border-t border-line" />
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs font-medium text-primary">Coverage</span>
        <span className="font-mono text-[10px] text-muted">{articleCount} headlines</span>
      </div>
      <div className="space-y-3">
        {labels.map(({ key, label, color }) => {
          const count = Number(breakdown[key]) || 0
          const share = articleCount > 0 ? (count / articleCount) * 100 : 0

          return (
            <div key={key}>
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-2 text-muted">
                  <span className={`size-1.5 rounded-full ${color}`} />
                  {label}
                </span>
                <span className="font-mono tabular-nums text-primary">
                  {count}
                  <span className="ml-1.5 text-muted">{Math.round(share)}%</span>
                </span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
                <div className={`h-full rounded-full ${color}`} style={{ width: `${share}%` }} />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default App
