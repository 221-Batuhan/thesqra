import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Activity, RefreshCw, X } from 'lucide-react'
import Header from './components/Header.jsx'
import MarketBrief from './components/MarketBrief.jsx'
import MetricCards from './components/MetricCards.jsx'
import NewsFeed from './components/NewsFeed.jsx'
import QuantSignalBar from './components/QuantSignalBar.jsx'
import SkeletonLoader from './components/SkeletonLoader.jsx'
import WatchlistHeatmap from './components/WatchlistHeatmap.jsx'
import './App.css'

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')
const WATCHLIST_SYMBOLS = ['AAPL', 'NVDA', 'TSLA', 'MSFT', 'AMZN']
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
  const [liveQuote, setLiveQuote] = useState(null)
  const [priceFlash, setPriceFlash] = useState(null)
  const [alertThreshold, setAlertThreshold] = useState(null)
  const [alertToast, setAlertToast] = useState(null)
  const terminalPrice = terminal?.price
  const livePriceRef = useRef(null)
  const flashTimerRef = useRef(null)
  const previousSentimentRef = useRef(null)
  const alertThresholdRef = useRef(null)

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

        const nextSentimentScore = getSentimentScore(payload.articles)
        const previousSentiment = previousSentimentRef.current
        const threshold = alertThresholdRef.current
        if (
          threshold !== null &&
          previousSentiment?.symbol === symbol &&
          previousSentiment.score >= threshold &&
          nextSentimentScore < threshold
        ) {
          setAlertToast({
            id: Date.now(),
            symbol,
            score: nextSentimentScore,
            threshold,
          })
        }
        previousSentimentRef.current = { symbol, score: nextSentimentScore }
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

  useEffect(() => {
    if (!Number.isFinite(Number(terminalPrice))) return undefined

    const eventSource = new EventSource(
      `${API_BASE_URL}/api/stream/${encodeURIComponent(symbol)}`,
    )
    livePriceRef.current = Number(terminalPrice)

    eventSource.onmessage = (event) => {
      try {
        const update = JSON.parse(event.data)
        const price = Number(update.price)
        const changePercent = Number(update.changePercent)
        if (
          update.symbol !== symbol ||
          !Number.isFinite(price) ||
          !Number.isFinite(changePercent)
        ) {
          return
        }

        const previousPrice = livePriceRef.current
        livePriceRef.current = price
        setLiveQuote({ ...update, price, changePercent })

        if (Number.isFinite(previousPrice) && price !== previousPrice) {
          const flash = {
            id: Date.now(),
            direction: price > previousPrice ? 'up' : 'down',
          }
          setPriceFlash(flash)
          window.clearTimeout(flashTimerRef.current)
          flashTimerRef.current = window.setTimeout(() => {
            setPriceFlash((current) => (current?.id === flash.id ? null : current))
          }, 900)
        }
      } catch {
        console.error('Received an invalid price stream update.')
      }
    }

    return () => {
      eventSource.close()
      livePriceRef.current = null
      window.clearTimeout(flashTimerRef.current)
    }
  }, [symbol, terminalPrice])

  useEffect(() => {
    if (alertThreshold === null) return undefined

    const controller = new AbortController()
    async function refreshSentiment() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/terminal/${encodeURIComponent(symbol)}`,
          { signal: controller.signal },
        )
        const payload = await response.json()
        if (!response.ok) {
          throw new Error(payload.error || `Unable to refresh ${symbol} sentiment.`)
        }

        const nextScore = getSentimentScore(payload.articles)
        const previous = previousSentimentRef.current
        const threshold = alertThresholdRef.current
        if (
          threshold !== null &&
          previous?.symbol === symbol &&
          previous.score >= threshold &&
          nextScore < threshold
        ) {
          setAlertToast({ id: Date.now(), symbol, score: nextScore, threshold })
        }
        previousSentimentRef.current = { symbol, score: nextScore }
        setTerminal(payload)
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          console.error(`Unable to refresh ${symbol} sentiment:`, requestError.message)
        }
      }
    }

    const intervalId = window.setInterval(refreshSentiment, 60 * 1000)
    return () => {
      controller.abort()
      window.clearInterval(intervalId)
    }
  }, [alertThreshold, symbol])

  useEffect(() => {
    if (!alertToast) return undefined
    const timeoutId = window.setTimeout(() => setAlertToast(null), 5000)
    return () => window.clearTimeout(timeoutId)
  }, [alertToast])

  function updateAlertThreshold(threshold) {
    alertThresholdRef.current = threshold
    setAlertThreshold(threshold)
  }

  function selectTicker(nextSymbol) {
    const normalized = nextSymbol.trim().toUpperCase()
    if (!normalized || (normalized === symbol && !error)) return

    setSymbol(normalized)
    setLoading(true)
    setError('')
    setTerminal(null)
    setLiveQuote(null)
    setPriceFlash(null)
    setAlertToast(null)
    livePriceRef.current = null
    previousSentimentRef.current = null
    window.clearTimeout(flashTimerRef.current)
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
        key={symbol}
        symbol={symbol}
        isDemoData={terminal ? (terminal.isDemoData || liveQuote?.isDemoData) : true}
        onSelectTicker={selectTicker}
      />
      <WatchlistHeatmap
        symbols={WATCHLIST_SYMBOLS}
        activeSymbol={symbol}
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
              price={liveQuote?.price ?? terminal.price}
              changePercent={liveQuote?.changePercent ?? terminal.changePercent}
              articles={terminal.articles}
              sentimentBreakdown={terminal.sentimentBreakdown}
              sentimentScore={sentimentScore}
              priceFlash={priceFlash?.direction}
              priceFlashKey={priceFlash?.id}
            />

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(280px,0.8fr)]">
              <div className="min-w-0 space-y-3">
                <QuantSignalBar
                  quantMetrics={terminal.quantMetrics}
                  alertThreshold={alertThreshold}
                  onAlertThresholdChange={updateAlertThreshold}
                />
                <Suspense
                  fallback={
                    <div
                      className="h-[340px] animate-pulse rounded-xl border border-line bg-panel sm:h-[390px]"
                      aria-label="Loading sentiment chart"
                    />
                  }
                >
                  <SentimentChartView
                    key={symbol}
                    data={terminal.chartData}
                    symbol={symbol}
                    compareSymbols={WATCHLIST_SYMBOLS}
                  />
                </Suspense>
              </div>
              <SignalComposition
                score={sentimentScore}
                breakdown={terminal.sentimentBreakdown}
                articleCount={terminal.articles.length}
              />
            </div>

            <MarketBrief marketBrief={terminal.marketBrief} />
            <NewsFeed articles={terminal.articles} />
          </div>
        ) : null}
      </main>

      <footer className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-4 text-[10px] text-muted sm:px-6 lg:px-10">
        <span>THESQRA TERMINAL <span className="text-white/20">·</span> MARKET DATA FOR RESEARCH</span>
        <span className="font-mono">NOT INVESTMENT ADVICE</span>
      </footer>
      {alertToast && (
        <div
          key={alertToast.id}
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-lg border border-negative/25 bg-[#171719] px-4 py-3 shadow-xl"
          role="alert"
          aria-live="assertive"
        >
          <span className="mt-1 size-2 shrink-0 rounded-full bg-negative" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-primary">
              {alertToast.symbol} sentiment alert
            </p>
            <p className="mt-1 text-[10px] leading-4 text-muted">
              Sentiment crossed below {alertToast.threshold} ({alertToast.score}/100).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAlertToast(null)}
            className="rounded p-1 text-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-positive/50"
            aria-label="Dismiss sentiment alert"
          >
            <X size={13} />
          </button>
        </div>
      )}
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
