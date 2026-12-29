# thesqra

An obsidian-dark financial sentiment terminal that brings market headlines, price action, and AI analysis into one view.
Built as a full-stack React and Express application, with resilient provider integrations and real-time price updates.

[![Live Demo placeholder](https://img.shields.io/badge/Live%20Demo-add%20deployment%20URL-10B981)](https://your-live-demo.example)
[Screenshot / GIF placeholder](./docs/thesqra-demo.gif)

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Recharts](https://img.shields.io/badge/Recharts-charts-8884D8)](https://recharts.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Finnhub API](https://img.shields.io/badge/Finnhub-market%20data-00AEEF)](https://finnhub.io/)
[![Gemini API](https://img.shields.io/badge/Google%20Gemini-sentiment-8E75B2?logo=googlegemini&logoColor=white)](https://ai.google.dev/)

> **Visual preview:** [Add a product screenshot or demo GIF at `docs/thesqra-demo.gif`](./docs/thesqra-demo.gif)<br />
> **Live deployment:** [Replace this placeholder with the live URL](https://your-live-demo.example)

## What it does

thesqra turns recent ticker news and market data into a focused research view: price and sentiment metrics, analyzed headlines, a sentiment-vs-price signal, and a concise market brief. Provider credentials stay on the server; the UI clearly identifies demo data when live sources are unavailable.

## Implemented features

- **News and sentiment scoring:** Scores a batch of recent headlines with Google Gemini using structured JSON output. Attempts models in order: `gemini-3.5-flash-lite` → `gemini-3.8-flash` → `gemini-4-hydrogen`; if all fail, deterministic keyword scoring keeps the terminal usable.
- **Quant Signal Bar:** Calculates Pearson correlation (`r`) between sentiment scores and adjacent chart-point price returns. It also flags bullish or bearish divergence. The Finnhub chart currently uses 60-minute candles; demo history is synthetic.
- **3-bullet AI Market Brief:** Generates a Bullish Driver, Bearish Risk, and Overall Tone in the same batched Gemini request as headline sentiment. Keyword fallback supplies a deterministic brief.
- **Multi-ticker heatmap and comparison:** `GET /api/watchlist?symbols=AAPL,NVDA,TSLA,MSFT,AMZN` returns cached ticker summaries (up to 8 symbols). The client color-codes aggregate sentiment and can overlay a second ticker's sentiment series on the chart.
- **Live prices and sentiment alerts:** `GET /api/stream/:symbol` sends Server-Sent Events price ticks every 12 seconds, closes work on client disconnect, and simulates ticks when live quotes are unavailable. Users can configure a client-side sentiment threshold; while enabled, sentiment is checked every minute and a toast appears when the active ticker crosses below it.
- **Security and production hardening:** Helmet security headers, a 60-request/15-minute API rate limit, an `ALLOWED_ORIGIN` CORS allowlist, ticker validation, masked 500 error responses, and `rel="noopener noreferrer"` on external article links.

## Architecture

```text
React + Vite client
  ├─ Terminal view, watchlist heatmap, chart comparison, sentiment alerts
  └─ REST + Server-Sent Events
       ↓
Express API
  ├─ 5-minute per-ticker in-memory terminal cache
  ├─ Finnhub quotes, company news, and 60-minute candles
  └─ Batched Gemini sentiment + market brief
       ↓
Deterministic demo data and keyword scoring when providers are unavailable
```

### API surface

| Route | Purpose |
| --- | --- |
| `GET /api/terminal/:symbol` | Full market, news, sentiment, chart, and quant-signal data for one ticker. |
| `GET /api/watchlist?symbols=AAPL,NVDA` | Lightweight summaries for up to 8 tickers. |
| `GET /api/stream/:symbol` | SSE price ticks for a ticker; sends an initial tick and updates every 12 seconds. |
| `GET /api/health` | Service health check. |

## API usage & resilience design

Third-party API quotas, latency, and free-tier `HTTP 429`/`503` spikes are expected failure modes, not exceptional edge cases.

- Terminal data is cached in memory per ticker for **5 minutes**, so the watchlist and terminal can reuse a fetched result instead of repeating provider calls.
- Headlines are sent as a **single batch** for sentiment and brief generation, reducing Gemini requests per ticker.
- Gemini attempts the ordered model fallback chain. On `429` or `503`, it logs a short warning, waits **1 second**, and advances to the next model.
- If all Gemini attempts fail, keyword scoring and a deterministic brief keep the response complete. Missing or unavailable Finnhub data falls back to demo market data; the price stream emits simulated ticks when it cannot obtain a live quote.
- Stream quotes use a short **10-second in-memory quote cache** to reduce duplicate upstream calls across clients. SSE connections stop their timers and active requests when clients disconnect.

No database or persistent price history is currently implemented. Terminal caching is in-memory and expires; it is not historical storage.

## Local setup

Requirements: Node.js 18+ and npm. Install and run the server and client separately.

1. Copy the server environment template. Add provider keys only to your local `.env`; never commit them.

   ```powershell
   Copy-Item server\.env.example server\.env
   ```

   Set `FINNHUB_API_KEY` and `GEMINI_API_KEY` in `server/.env` for provider-backed data. They may be left blank to use demo mode. Set `PORT=5000` and `ALLOWED_ORIGIN=http://localhost:5173` for the defaults.

2. Install dependencies and start the API:

   ```powershell
   cd server
   npm install
   npm run dev
   ```

3. In a second terminal, install dependencies and start the client:

   ```powershell
   cd client
   npm install
   npm run dev
   ```

   Open `http://localhost:5173`; the API defaults to `http://localhost:5000`. To use another API URL, set `VITE_API_URL` in the client build environment.

4. Run checks from the repository root:

   ```powershell
   cd server
   npm test

   cd ..\client
   npm run lint
   npm run build
   ```

## Deployment

The Express API can be deployed to Render or Railway; the Vite client can be deployed to Vercel. Configure `FINNHUB_API_KEY`, `GEMINI_API_KEY`, and `ALLOWED_ORIGIN` on the backend, and set `VITE_API_URL` to the deployed API base URL when building the client. Free-tier backend services may sleep between requests, so plan for a cold-start delay on the first visit and stream connection.

## Roadmap

- Persist market and sentiment history in SQLite or PostgreSQL.
- Add 30-day and longer-term sentiment/price trendlines backed by stored history.
- Replace the Live Demo and screenshot/GIF placeholders above with deployment and product captures.
