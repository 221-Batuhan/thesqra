function calculateCorrelationAndDivergence(chartData) {
  const points = Array.isArray(chartData)
    ? chartData.filter(
        (point) =>
          Number.isFinite(Number(point.price)) &&
          Number.isFinite(Number(point.sentimentScore))
      )
    : [];

  if (points.length < 3) {
    return {
      correlation: null,
      divergence: {
        type: "insufficient_data",
        message: "Not enough price and sentiment history to evaluate the signal.",
      },
    };
  }

  const sentimentScores = points.map((point) => Number(point.sentimentScore));
  const returns = points.slice(1).map((point, index) => {
    const previousPrice = Number(points[index].price);
    return (Number(point.price) - previousPrice) / previousPrice;
  });
  const pairedSentiment = sentimentScores.slice(1);
  const meanSentiment = pairedSentiment.reduce((sum, score) => sum + score, 0) /
    pairedSentiment.length;
  const meanReturn = returns.reduce((sum, value) => sum + value, 0) / returns.length;

  const covariance = returns.reduce(
    (sum, value, index) =>
      sum + (value - meanReturn) * (pairedSentiment[index] - meanSentiment),
    0
  );
  const returnVariance = returns.reduce(
    (sum, value) => sum + (value - meanReturn) ** 2,
    0
  );
  const sentimentVariance = pairedSentiment.reduce(
    (sum, value) => sum + (value - meanSentiment) ** 2,
    0
  );
  const correlation =
    returnVariance === 0 ||
    sentimentVariance === 0 ||
    returns.some((value) => !Number.isFinite(value))
      ? null
      : Math.max(
          -1,
          Math.min(1, covariance / Math.sqrt(returnVariance * sentimentVariance))
        );

  const latestPrice = Number(points[points.length - 1].price);
  const previousPrice = Number(points[points.length - 2].price);
  const averageSentiment =
    sentimentScores.reduce((sum, score) => sum + score, 0) / sentimentScores.length;
  const priceDirection = Math.sign(latestPrice - previousPrice);
  const sentimentDirection = Math.sign(averageSentiment);

  let divergence;
  if (priceDirection < 0 && sentimentDirection > 0) {
    divergence = {
      type: "bullish_divergence",
      message: "Price is trending down while average sentiment is positive.",
    };
  } else if (priceDirection > 0 && sentimentDirection < 0) {
    divergence = {
      type: "bearish_divergence",
      message: "Price is trending up while average sentiment is negative.",
    };
  } else {
    divergence = {
      type: "aligned",
      message: "Price direction and average sentiment are aligned.",
    };
  }

  return { correlation, divergence };
}

module.exports = { calculateCorrelationAndDivergence };
