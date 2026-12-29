import { useState } from 'react'

const SIGNAL_STYLES = {
  aligned: {
    label: 'Aligned',
    className: 'border-positive/20 bg-positive/[0.08] text-positive',
  },
  bullish_divergence: {
    label: 'Bullish divergence',
    className: 'border-amber-400/20 bg-amber-400/[0.08] text-amber-300',
  },
  bearish_divergence: {
    label: 'Bearish divergence',
    className: 'border-negative/20 bg-negative/[0.08] text-negative',
  },
  insufficient_data: {
    label: 'Insufficient data',
    className: 'border-line bg-white/[0.03] text-muted',
  },
}

function QuantSignalBar({ quantMetrics, alertThreshold, onAlertThresholdChange }) {
  const [isEditingAlert, setIsEditingAlert] = useState(false)
  const [thresholdDraft, setThresholdDraft] = useState('-40')
  const correlation = quantMetrics?.correlation
  const hasCorrelation = Number.isFinite(correlation)
  const signal =
    SIGNAL_STYLES[quantMetrics?.divergence?.type] ?? SIGNAL_STYLES.insufficient_data

  function openAlertEditor() {
    setThresholdDraft(String(alertThreshold ?? -40))
    setIsEditingAlert(true)
  }

  function saveAlert(event) {
    event.preventDefault()
    const threshold = Number(thresholdDraft)
    if (!Number.isFinite(threshold) || threshold < -100 || threshold > 100) {
      return
    }

    onAlertThresholdChange(threshold)
    setIsEditingAlert(false)
  }

  return (
    <section
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-[#111113] px-4 py-3"
      aria-label="Sentiment and price correlation"
    >
      <div className="flex items-center gap-3">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
          Sentiment / price
        </span>
        <span className="font-mono text-sm font-medium tabular-nums text-primary">
          r = {hasCorrelation ? `${correlation >= 0 ? '+' : ''}${correlation.toFixed(2)}` : 'n/a'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] ${signal.className}`}
          title={quantMetrics?.divergence?.message}
        >
          {signal.label}
        </span>
        {alertThreshold === null ? (
          <button
            type="button"
            onClick={openAlertEditor}
            className="rounded-md border border-line px-2.5 py-1.5 text-[9px] font-medium text-muted transition hover:border-white/20 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-positive/50"
          >
            Alert
          </button>
        ) : (
          <>
            <span className="font-mono text-[9px] text-amber-300">
              Alert &lt; {alertThreshold > 0 ? '+' : ''}{alertThreshold}
            </span>
            <button
              type="button"
              onClick={openAlertEditor}
              className="rounded-md border border-line px-2 py-1.5 text-[9px] text-muted transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-positive/50"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onAlertThresholdChange(null)}
              className="rounded-md px-1.5 py-1.5 text-[9px] text-muted transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-positive/50"
              aria-label="Disable sentiment alert"
            >
              Off
            </button>
          </>
        )}
      </div>
      {isEditingAlert && (
        <form
          onSubmit={saveAlert}
          className="flex w-full flex-wrap items-center justify-end gap-2 border-t border-line pt-3"
        >
          <label htmlFor="sentiment-alert-threshold" className="text-[10px] text-muted">
            Alert when sentiment drops below
          </label>
          <input
            id="sentiment-alert-threshold"
            type="number"
            min="-100"
            max="100"
            step="1"
            required
            value={thresholdDraft}
            onChange={(event) => setThresholdDraft(event.target.value)}
            className="w-16 rounded-md border border-line bg-black/20 px-2 py-1 font-mono text-[10px] text-primary outline-none focus:border-positive/50"
          />
          <button
            type="submit"
            className="rounded-md border border-positive/20 bg-positive/[0.08] px-2.5 py-1.5 text-[9px] font-medium text-positive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-positive/50"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setIsEditingAlert(false)}
            className="rounded-md px-2 py-1.5 text-[9px] text-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-positive/50"
          >
            Cancel
          </button>
        </form>
      )}
    </section>
  )
}

export default QuantSignalBar
