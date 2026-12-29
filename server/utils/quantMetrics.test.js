const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateCorrelationAndDivergence } = require("./quantMetrics");

test("returns null correlation and insufficient data for short history", () => {
  const result = calculateCorrelationAndDivergence([
    { price: 100, sentimentScore: 0.2 },
    { price: 101, sentimentScore: 0.4 },
  ]);

  assert.equal(result.correlation, null);
  assert.equal(result.divergence.type, "insufficient_data");
});

test("calculates correlation and detects bullish price-sentiment divergence", () => {
  const result = calculateCorrelationAndDivergence([
    { price: 100, sentimentScore: 0.1 },
    { price: 102, sentimentScore: 0.5 },
    { price: 101, sentimentScore: 0.7 },
    { price: 99, sentimentScore: 0.8 },
  ]);

  assert.ok(result.correlation >= -1 && result.correlation <= 1);
  assert.equal(result.divergence.type, "bullish_divergence");
});

test("pairs each price return with its day's sentiment score", () => {
  const result = calculateCorrelationAndDivergence([
    { price: 100, sentimentScore: 0.5 },
    { price: 110, sentimentScore: 0 },
    { price: 99, sentimentScore: 1 },
    { price: 108.9, sentimentScore: 0 },
  ]);

  assert.ok(Math.abs(result.correlation + 1) < 1e-12);
});

test("returns null correlation when either series has zero variance", () => {
  const result = calculateCorrelationAndDivergence([
    { price: 100, sentimentScore: 0.1 },
    { price: 100, sentimentScore: 0.2 },
    { price: 100, sentimentScore: 0.3 },
  ]);

  assert.equal(result.correlation, null);
});
