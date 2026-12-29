const BRIEF_ROWS = [
  { key: 'bullishDriver', label: 'Bullish Driver', color: '#10B981' },
  { key: 'bearishRisk', label: 'Bearish Risk', color: '#EF4444' },
  { key: 'overallTone', label: 'Overall Tone', color: '#71717A' },
]

const EMPTY_BRIEF = {
  bullishDriver: 'No clear bullish driver emerged from the analyzed headlines.',
  bearishRisk: 'No prominent bearish risk emerged from the analyzed headlines.',
  overallTone: 'Overall tone is mixed based on the available headlines.',
}

function MarketBrief({ marketBrief }) {
  const brief = marketBrief && typeof marketBrief === 'object' ? marketBrief : EMPTY_BRIEF

  return (
    <section
      className="rounded-xl border border-line bg-[#111113] px-5 py-4 sm:px-6"
      aria-labelledby="market-brief-title"
    >
      <h2
        id="market-brief-title"
        className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted"
      >
        Market brief
      </h2>
      <dl className="space-y-2.5">
        {BRIEF_ROWS.map(({ key, label, color }) => {
          const text =
            typeof brief[key] === 'string' && brief[key].trim()
              ? brief[key]
              : EMPTY_BRIEF[key]

          return (
            <div key={key} className="grid gap-1.5 sm:grid-cols-[132px_minmax(0,1fr)] sm:items-start">
              <dt className="inline-flex items-center gap-2 text-[10px] font-medium text-muted">
                <span
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                {label}
              </dt>
              <dd className="text-xs leading-5 text-primary/90">{text}</dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

export default MarketBrief
