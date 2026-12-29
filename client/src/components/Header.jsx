import { useState } from 'react'
import { Activity, Search } from 'lucide-react'

const QUICK_TICKERS = ['AAPL', 'NVDA', 'TSLA', 'MSFT']

function Header({ symbol, isDemoData, onSelectTicker }) {
  const [query, setQuery] = useState(symbol)

  function handleSubmit(event) {
    event.preventDefault()
    const normalized = query.trim().toUpperCase()
    setQuery(normalized)
    onSelectTicker(normalized)
  }

  function handleQuickSelect(ticker) {
    setQuery(ticker)
    onSelectTicker(ticker)
  }

  return (
    <header className="border-b border-line bg-terminal">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-10">
        <div className="flex items-center justify-between gap-5">
          <a
            href="/"
            aria-label="thesqra home"
            className="whitespace-nowrap text-[21px] font-semibold tracking-[-0.075em] text-primary"
          >
            thesqra<span className="text-positive">.</span>
          </a>

          <div
            className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-medium ${
              isDemoData
                ? 'border-amber-400/20 bg-amber-400/[0.06] text-amber-300'
                : 'border-positive/20 bg-positive/[0.06] text-positive'
            }`}
            aria-live="polite"
          >
            <span
              className={`size-1.5 rounded-full ${
                isDemoData ? 'bg-amber-300' : 'bg-positive'
              }`}
            />
            <span>{isDemoData ? 'Demo Mode' : 'Live'}</span>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <form onSubmit={handleSubmit} className="relative min-w-0 sm:w-56">
            <label htmlFor="ticker-search" className="sr-only">
              Search ticker symbol
            </label>
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              id="ticker-search"
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search ticker..."
              autoComplete="off"
              maxLength={10}
              className="h-9 w-full rounded-md border border-line bg-panel pl-9 pr-3 font-mono text-xs uppercase text-primary outline-none transition placeholder:font-sans placeholder:normal-case placeholder:text-muted/70 focus:border-positive/50 focus:ring-1 focus:ring-positive/20"
            />
          </form>

          <div className="flex items-center gap-1.5">
            <span className="mr-1 hidden text-[9px] font-semibold uppercase tracking-[0.14em] text-muted lg:block">
              Watchlist
            </span>
            {QUICK_TICKERS.map((ticker) => (
              <button
                key={ticker}
                type="button"
                onClick={() => handleQuickSelect(ticker)}
                aria-pressed={symbol === ticker}
                className={`rounded-md border px-2.5 py-1.5 font-mono text-[10px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-positive/50 ${
                  symbol === ticker
                    ? 'border-white/15 bg-white/[0.07] text-primary'
                    : 'border-transparent text-muted hover:border-line hover:bg-white/[0.03] hover:text-primary'
                }`}
              >
                {ticker}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="hidden border-t border-line/60 md:block">
        <div className="mx-auto flex max-w-[1440px] items-center gap-2 px-4 py-2 text-[9px] uppercase tracking-[0.16em] text-muted sm:px-6 lg:px-10">
          <Activity size={11} className="text-positive" />
          Financial news sentiment terminal
          <span className="ml-auto font-mono tracking-normal">MARKET FEED</span>
        </div>
      </div>
    </header>
  )
}

export default Header
