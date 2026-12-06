(() => {
  'use strict';

  const DEFAULT_THRESHOLDS = {rewardPin: 100, rewardStickers: 300, rewardPen: 400, rewardMug: 500};

  function normalizeThresholds(thresholds = {}) {
    const normalized = {};
    for (const key of Object.keys(DEFAULT_THRESHOLDS)) {
      const raw = thresholds?.[key];
      const value = Number(raw);
      normalized[key] = raw !== undefined && raw !== null && raw !== '' && Number.isInteger(value) && value >= 0 && value <= 10000
        ? value
        : DEFAULT_THRESHOLDS[key];
    }
    if (!(normalized.rewardPin < normalized.rewardStickers && normalized.rewardStickers < normalized.rewardPen && normalized.rewardPen < normalized.rewardMug)) {
      return {...DEFAULT_THRESHOLDS};
    }
    return normalized;
  }

  function prizeForPoints(score, thresholds = DEFAULT_THRESHOLDS) {
    const points = Number(score);
    if (!Number.isInteger(points) || points < 0) return 'Nema nagrade';
    const normalized = normalizeThresholds(thresholds);
    if (points >= normalized.rewardMug) return 'Šolja';
    if (points >= normalized.rewardPen) return 'Hemijska olovka';
    if (points >= normalized.rewardStickers) return 'Nalepnice';
    if (points >= normalized.rewardPin) return 'Pin';
    return 'Nema nagrade';
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = {prizeForPoints, normalizeThresholds, DEFAULT_THRESHOLDS};
  else window.BoothBaitPrizes = {prizeForPoints, normalizeThresholds, DEFAULT_THRESHOLDS};
})();