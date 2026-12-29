require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const newsService = require("./services/newsService");
const sentimentService = require("./services/sentimentService");
const cache = require("./utils/cache");

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const TICKER_PATTERN = /^[A-Za-z0-9.\-^]{1,10}$/;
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
    const symbol = requestedSymbol.toUpperCase();

    const cachedTerminal = cache.get(symbol);
    if (cachedTerminal) {
      return res.json(cachedTerminal);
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

    const terminal = {
      symbol,
      price: marketData.price,
      changePercent: marketData.changePercent,
      aggregateSentiment,
      sentimentBreakdown,
      articles,
      chartData: marketData.chartData.map((point, index) => ({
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
      })),
      isDemoData: marketData.isDemoData || sentimentResult.isDemoData,
    };

    cache.set(symbol, terminal);
    return res.json(terminal);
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
