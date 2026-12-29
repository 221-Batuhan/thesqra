const axios = require("axios");

const FINNHUB_BASE_URL = "https://finnhub.io/api/v1";
const REQUEST_TIMEOUT_MS = 8000;
const LIVE_QUOTE_TTL_MS = 10000;
const liveQuoteCache = new Map();
const warnedQuoteSymbols = new Set();
const MOCK_PRICES = {
  AAPL: 198.45,
  AMZN: 224.12,
  GOOGL: 176.38,
  META: 624.5,
  MSFT: 445.2,
  NVDA: 142.75,
  TSLA: 352.4,
};

function hashSymbol(symbol) {
  return Array.from(symbol).reduce((hash, character) => hash + character.charCodeAt(0), 0);
}

function getMockQuote(symbol) {
  const seed = hashSymbol(symbol);
  const basePrice = MOCK_PRICES[symbol] || 40 + (seed % 460);
  const price = Number((basePrice + ((seed % 11) - 5) * 0.37).toFixed(2));
  const changePercent = Number((((seed % 81) - 40) / 10).toFixed(2));
  return { price, changePercent };
}

function getMockArticles(symbol) {
  const now = Date.now();
  const headlines = [
    {
      title: `${symbol} shares steady as investors assess the latest earnings outlook`,
      source: "Demo Market Wire",
    },
    {
      title: `Analysts weigh growth prospects and valuation for ${symbol}`,
      source: "Demo Business Desk",
    },
    {
      title: `${symbol} faces mixed signals amid broader market trading`,
      source: "Demo Finance News",
    },
    {
      title: `Investors monitor new product and demand trends at ${symbol}`,
      source: "Demo Market Wire",
    },
    {
      title: `${symbol} outlook remains in focus ahead of upcoming results`,
      source: "Demo Business Desk",
    },
  ];

  return headlines.map((headline, index) => ({
    ...headline,
    url: `https://example.com/demo/${symbol.toLowerCase()}/story-${index + 1}`,
    publishedAt: new Date(now - (index + 1) * 90 * 60 * 1000).toISOString(),
  }));
}

function createMockChart(symbol, price, changePercent) {
  const seed = hashSymbol(symbol);
  const startingPrice = price / (1 + changePercent / 100);
  const now = Date.now();

  return Array.from({ length: 12 }, (_, index) => {
    const progress = (index + 1) / 12;
    const variation = Math.sin(index * 1.7 + seed) * price * 0.004;
    return {
      time: new Date(now - (11 - index) * 60 * 60 * 1000).toISOString(),
      price: Number((startingPrice + (price - startingPrice) * progress + variation).toFixed(2)),
    };
  });
}

function toArticle(article) {
  const publishedAt = Number.isFinite(article.datetime)
    ? new Date(article.datetime * 1000).toISOString()
    : new Date().toISOString();
  return {
    title: article.headline,
    source: article.source || "Unknown",
    url: article.url,
    publishedAt,
  };
}

async function fetchFinnhubMarketData(symbol, apiKey) {
  const to = new Date();
  const from = new Date(to.getTime() - 7 * 24 * 60 * 60 * 1000);
  const [quoteResponse, newsResponse] = await Promise.all([
    axios.get(`${FINNHUB_BASE_URL}/quote`, {
      params: { symbol, token: apiKey },
      timeout: REQUEST_TIMEOUT_MS,
    }),
    axios.get(`${FINNHUB_BASE_URL}/company-news`, {
      params: {
        symbol,
        from: from.toISOString().slice(0, 10),
        to: to.toISOString().slice(0, 10),
        token: apiKey,
      },
      timeout: REQUEST_TIMEOUT_MS,
    }),
  ]);

  const quote = quoteResponse.data;
  const articles = Array.isArray(newsResponse.data)
    ? newsResponse.data
        .filter((article) => article.headline && article.url)
        .slice(0, 10)
        .map(toArticle)
    : [];
  if (!Number.isFinite(quote.c) || quote.c <= 0 || articles.length === 0) {
    throw new Error("Finnhub returned incomplete market data");
  }

  const chartData = await fetchCandles(symbol, apiKey, quote.c, quote.dp || 0);
  return {
    price: quote.c,
    changePercent: Number.isFinite(quote.dp) ? quote.dp : 0,
    articles,
    chartData: chartData || createMockChart(symbol, quote.c, quote.dp || 0),
    isDemoData: !chartData,
  };
}

async function fetchCandles(symbol, apiKey) {
  const to = Math.floor(Date.now() / 1000);
  const from = to - 24 * 60 * 60;
  try {
    const response = await axios.get(`${FINNHUB_BASE_URL}/stock/candle`, {
      params: { symbol, resolution: "60", from, to, token: apiKey },
      timeout: REQUEST_TIMEOUT_MS,
    });
    const candles = response.data;
    if (candles.s !== "ok" || !Array.isArray(candles.t) || !Array.isArray(candles.c)) {
      return null;
    }
    return candles.t.map((timestamp, index) => ({
      time: new Date(timestamp * 1000).toISOString(),
      price: candles.c[index],
    }));
  } catch (error) {
    return null;
  }
}

async function getMarketData(symbol) {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (apiKey) {
    try {
      return await fetchFinnhubMarketData(symbol, apiKey);
    } catch (error) {
      console.warn("Finnhub data unavailable; using demo market data.");
    }
  }

  const quote = getMockQuote(symbol);
  const articles = getMockArticles(symbol);
  return {
    ...quote,
    articles,
    chartData: createMockChart(symbol, quote.price, quote.changePercent),
    isDemoData: true,
  };
}

async function getPriceTick(symbol, { price, changePercent, basePrice, signal }) {
  const apiKey = process.env.FINNHUB_API_KEY?.trim();
  if (apiKey) {
    const cachedQuote = liveQuoteCache.get(symbol);
    if (cachedQuote && cachedQuote.expiresAt > Date.now()) {
      return { ...cachedQuote.value, time: new Date().toISOString() };
    }

    try {
      const response = await axios.get(`${FINNHUB_BASE_URL}/quote`, {
        params: { symbol, token: apiKey },
        timeout: REQUEST_TIMEOUT_MS,
        signal,
      });
      const quote = response.data;
      if (!Number.isFinite(quote.c) || quote.c <= 0) {
        throw new Error("Finnhub returned an invalid quote");
      }

      const value = {
        symbol,
        price: quote.c,
        changePercent: Number.isFinite(quote.dp) ? quote.dp : changePercent,
        isDemoData: false,
      };
      liveQuoteCache.set(symbol, {
        value,
        expiresAt: Date.now() + LIVE_QUOTE_TTL_MS,
      });
      warnedQuoteSymbols.delete(symbol);
      return { ...value, time: new Date().toISOString() };
    } catch (error) {
      if (signal?.aborted) {
        throw error;
      }
      if (!warnedQuoteSymbols.has(symbol)) {
        console.warn(`Finnhub quote unavailable for ${symbol}; using simulated price ticks.`);
        warnedQuoteSymbols.add(symbol);
      }
    }
  }

  const currentPrice = Number(price);
  if (!Number.isFinite(currentPrice) || currentPrice <= 0) {
    throw new Error(`Cannot simulate a price tick for ${symbol} without a valid price.`);
  }

  const movement = (Math.random() * 2 - 1) * 0.0003;
  let nextPrice = Number((currentPrice * (1 + movement)).toFixed(2));
  if (nextPrice === currentPrice) {
    nextPrice = Number((currentPrice + (movement >= 0 ? 0.01 : -0.01)).toFixed(2));
  }
  const referencePrice =
    Number.isFinite(basePrice) && basePrice > 0
      ? basePrice
      : currentPrice / (1 + Number(changePercent || 0) / 100);

  return {
    symbol,
    price: nextPrice,
    changePercent:
      referencePrice > 0
        ? Number((((nextPrice / referencePrice) - 1) * 100).toFixed(2))
        : Number(changePercent) || 0,
    time: new Date().toISOString(),
    isDemoData: true,
  };
}

module.exports = { getMarketData, getPriceTick };
