# Security review summary

**Review date:** 2026-12-29  
**Scope:** React/Vite client and Express API

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟠 HIGH | `server/.env` | 2-3 | Populated provider credentials are present in the local environment file. Root ignore rules now prevent accidental additions, but this workspace has no Git metadata to determine whether the credentials were previously committed. Rotate them if they were ever pushed or shared. | 10/10 |
| 2 | ⚪ LOW | `client/src/App.jsx` | 9 | The backend URL was hard-coded to localhost, preventing configuration for HTTPS deployments. Fixed by reading `VITE_API_URL` with a localhost fallback. | 10/10 |

## Remediations applied

- Added root ignore rules for dependency folders, environment files (while allowing `.env.example`), build output, logs, operating-system files, and VS Code folders. Removed the client ignore exception that allowed a `.vscode` file.
- Added `server/.env.example` with empty values for `PORT`, `FINNHUB_API_KEY`, `GEMINI_API_KEY`, `HF_API_KEY`, and `ALLOWED_ORIGIN`.
- Added Helmet response headers and a 60-requests-per-15-minute API rate limit with a JSON `429` response.
- Restricted browser CORS origins to the comma-separated `ALLOWED_ORIGIN` list, defaulting to `http://localhost:5173`.
- Added strict ticker validation and normalization, and kept error responses generic so stack traces and upstream details are not sent to clients.
- Configured the client to use `VITE_API_URL`. Article links already use `rel="noopener noreferrer"`.
- Scanned client and server source files for credential-like literals; none were found. The local `.env` is configuration, not source, and its values are intentionally not included here.

## Validation and deployment notes

- Client lint and production build passed.
- API smoke checks passed for security headers, CORS allowlisting, invalid tickers, and JSON rate-limit responses.
- `npm test` completed, but the server currently contains no discovered tests.
- `express-rate-limit` uses an in-memory store by default. Use a shared store if deploying multiple API instances, and configure trusted proxy hops if the API runs behind a reverse proxy.
- Set `VITE_API_URL` to the deployed API base URL and `ALLOWED_ORIGIN` to the exact deployed client origin. The local credentials in `server/.env` were not changed; rotate them if they were exposed outside this machine.
