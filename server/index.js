require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const newsService = require("./services/newsService");
const sentimentService = require("./services/sentimentService");
const cache = require("./utils/cache");
const { calculateCorrelationAndDivergence } = require("./utils/quantMetrics");

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const TICKER_PATTERN = /^[A-Za-z0-9.\-^]{1,10}$/;
const TERMINAL_CACHE_TTL_MS = 5 * 60 * 1000;
const PRICE_STREAM_INTERVAL_MS = 12 * 1000;
const configuredOrigins =
  process.env.ALLOWED_ORIGIN?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean) || [];
const allowedOrigins =
  configuredOrigins.length > 0
    ? configuredOrigins
    : ["http://localhost:5173"];
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return res
      .status(429)
      .json({ error: "Too many requests. Please try again later." });
  },
});

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      return callback(null, !origin || allowedOrigins.includes(origin));
    },
  })
);
app.use("/api/", apiLimiter);
app.use(express.json());

function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

async function getTerminalData(symbol) {
  const cachedTerminal = cache.get(symbol);
  if (cachedTerminal) {
    return cachedTerminal;
  }

  const marketData = await newsService.getMarketData(symbol);
  const sentimentResult = await sentimentService.scoreHeadlines(
    marketData.articles.map((article) => article.title)
  );
  const articles = marketData.articles.map((article, index) => ({
    ...article,
    sentiment: sentimentResult.sentiments[index],
  }));

  const sentimentBreakdown = {
    positive: 0,
    neutral: 0,
    negative: 0,
  };
  articles.forEach(({ sentiment }) => {
    sentimentBreakdown[sentiment.label] += 1;
  });

  const highestCount = Math.max(...Object.values(sentimentBreakdown));
  const leadingLabels = Object.entries(sentimentBreakdown)
    .filter(([, count]) => count === highestCount)
    .map(([label]) => label);
  const aggregateSentiment =
    leadingLabels.length === 1 ? leadingLabels[0] : "neutral";

  const chartData = marketData.chartData.map((point, index) => ({
    ...point,
    sentimentScore:
      articles.length === 0
        ? 0
        : articles[index % articles.length].sentiment.score *
          (articles[index % articles.length].sentiment.label === "negative"
            ? -1
            : articles[index % articles.length].sentiment.label === "neutral"
              ? 0
              : 1),
  }));

  const terminal = {
    symbol,
    price: marketData.price,
    changePercent: marketData.changePercent,
    aggregateSentiment,
    sentimentBreakdown,
    marketBrief: sentimentResult.marketBrief,
    articles,
    chartData,
    quantMetrics: calculateCorrelationAndDivergence(chartData),
    isDemoData: marketData.isDemoData || sentimentResult.isDemoData,
  };

  cache.set(symbol, terminal, TERMINAL_CACHE_TTL_MS);
  return terminal;
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "thesqra-api" });
});

app.get(
  "/api/terminal/:symbol",
  asyncHandler(async (req, res) => {
    const requestedSymbol = req.params.symbol;
    if (!TICKER_PATTERN.test(requestedSymbol)) {
      return res.status(400).json({ error: "Invalid ticker symbol" });
    }
    const terminal = await getTerminalData(requestedSymbol.toUpperCase());
    return res.json(terminal);
  })
);

app.get(
  "/api/watchlist",
  asyncHandler(async (req, res) => {
    if (typeof req.query.symbols !== "string") {
      return res.status(400).json({ error: "Provide symbols as a comma-separated list." });
    }

    const requestedSymbols = req.query.symbols.split(",").map((symbol) => symbol.trim());
    if (requestedSymbols.length > 8) {
      return res.status(400).json({ error: "A watchlist can contain at most 8 symbols." });
    }
    if (requestedSymbols.some((symbol) => !TICKER_PATTERN.test(symbol))) {
      return res.status(400).json({ error: "Invalid ticker symbol in watchlist." });
    }

    const symbols = requestedSymbols.map((symbol) => symbol.toUpperCase());
    const summaries = await Promise.all(
      symbols.map(async (symbol) => {
        const terminal = await getTerminalData(symbol);
        return {
          symbol: terminal.symbol,
          price: terminal.price,
          changePercent: terminal.changePercent,
          aggregateSentiment: terminal.aggregateSentiment,
        };
      })
    );
    return res.json(summaries);
  })
);

app.get(
  "/api/stream/:symbol",
  asyncHandler(async (req, res) => {
    const requestedSymbol = req.params.symbol;
    if (!TICKER_PATTERN.test(requestedSymbol)) {
      return res.status(400).json({ error: "Invalid ticker symbol" });
    }

    const symbol = requestedSymbol.toUpperCase();
    let disconnected = false;
    let timer;
    let activeRequest;
    const cleanup = () => {
      if (disconnected) {
        return;
      }
      disconnected = true;
      clearTimeout(timer);
      activeRequest?.abort();
    };

    req.on("close", () => {
      if (req.aborted || res.destroyed) {
        cleanup();
      }
    });
    res.on("close", cleanup);

    const terminal = await getTerminalData(symbol);
    if (disconnected) {
      return;
    }

    res.status(200).set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders();
    res.write("retry: 5000\n\n");

    let currentPrice = Number(terminal.price);
    let currentChangePercent = Number(terminal.changePercent) || 0;
    const referencePrice =
      currentPrice / (1 + currentChangePercent / 100);
    const initialTick = {
      symbol,
      price: currentPrice,
      changePercent: currentChangePercent,
      time: new Date().toISOString(),
      isDemoData: terminal.isDemoData,
    };
    res.write(`data: ${JSON.stringify(initialTick)}\n\n`);

    async function sendPriceTick() {
      if (disconnected) {
        return;
      }

      const requestController = new AbortController();
      activeRequest = requestController;
      try {
        const tick = await newsService.getPriceTick(symbol, {
          price: currentPrice,
          changePercent: currentChangePercent,
          basePrice: referencePrice,
          signal: requestController.signal,
        });
        if (disconnected) {
          return;
        }

        currentPrice = tick.price;
        currentChangePercent = tick.changePercent;
        res.write(`data: ${JSON.stringify(tick)}\n\n`);
      } catch (error) {
        if (!disconnected) {
          console.error("Price stream update failed:", error.name || "Error");
          res.write(
            `event: stream-error\ndata: ${JSON.stringify({ error: "Price update unavailable" })}\n\n`
          );
        }
      } finally {
        if (activeRequest === requestController) {
          activeRequest = undefined;
        }
        if (!disconnected) {
          timer = setTimeout(sendPriceTick, PRICE_STREAM_INTERVAL_MS);
        }
      }
    }

    timer = setTimeout(sendPriceTick, PRICE_STREAM_INTERVAL_MS);
  })
);

app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const status = err.type === "entity.parse.failed" ? 400 : 500;
  if (status >= 500) {
    console.error("API request failed:", err.name || "Error");
  }
  return res.status(status).json({
    error: status === 400 ? "Invalid JSON request body" : "Internal server error",
  });
});

app.listen(PORT, () => {
  console.log(`thesqra API listening on port ${PORT}`);
});
