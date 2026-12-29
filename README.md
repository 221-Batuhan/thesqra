# thesqra.

### Financial News Sentiment Terminal

thesqra turns a ticker's recent financial headlines and market data into one sentiment-aware terminal view. It reduces context switching by pairing news, price action, and per-headline Gemini sentiment scores, while clearly marking demo data when providers are unavailable.

## Architecture

```text
+----------------------+       GET /api/terminal/:symbol
| React + Vite Client  | -----------------------------------+
| Tailwind · Recharts  |                                    |
+----------------------+                                    v
                                              +-------------------------------+
                                              | Express REST API              |
                                              | 5-minute in-memory TTL cache  |
                                              +---------------+---------------+
                                                              |
                                         cache miss            |
                                  +---------------------------+---------------------+
                                  |                                                 |
                                  v                                                 v
                    +--------------------------+                   +--------------------------+
                    | Finnhub                  |                   | Google Gemini API        |
                    | quotes · news · candles  |                   | sentiment scoring        |
                    +--------------------------+                   +--------------------------+
```

## Key engineering decisions

- **Structured Gemini sentiment:** Gemini scores each financial headline with a constrained JSON response containing a sentiment label and confidence score.
- **Server-side provider access:** Finnhub and Google Gemini credentials stay in the Express API rather than the browser. The API also normalizes provider responses and caches terminal results per ticker for five minutes to reduce repeated upstream requests.
- **Graceful demo mode:** Missing or rejected keys, provider errors, and rate limits fall back to deterministic mock market data and keyword-based sentiment. The API returns `isDemoData` so the client can identify demo results instead of presenting them as live.

## Run locally

Requirements: Node.js and npm.

1. From the repository root, create the server environment file:

   ```powershell
   Copy-Item server\.env.example server\.env
   ```

2. Set the following values in `server/.env`. Provider keys are optional; leave them blank to use demo mode.

   ```dotenv
   PORT=5000
   FINNHUB_API_KEY=
   GEMINI_API_KEY=
   HF_API_KEY=
   ALLOWED_ORIGIN=http://localhost:5173
   ```

   Add your Finnhub and Google Gemini API keys locally for live provider data. Set `ALLOWED_ORIGIN` to your deployed client origin in production. Do not commit credentials.

3. Start the API in one terminal:

   ```powershell
   cd server
   npm install
   npm run dev
   ```

4. Start the client in a second terminal:

   ```powershell
   cd client
   npm install
   npm run dev
   ```

   Open `http://localhost:5173`. The API listens on `http://localhost:5000`.

   For deployment, set `VITE_API_URL` to the API base URL in the client build environment and set `ALLOWED_ORIGIN` to the exact client origin on the server.

## Demo & deployment

- **45-second demo GIF:** [Placeholder — add `docs/thesqra-demo.gif`](./docs/thesqra-demo.gif)
- **Live deployment:** [Placeholder — replace with the deployed URL](https://your-live-deployment.example)
