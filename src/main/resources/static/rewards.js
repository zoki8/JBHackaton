(() => {
  'use strict';

  function prizeForCorrectAnswers(score) {
    const correct = Number(score);
    if (!Number.isInteger(correct) || correct < 0) return 'Nema nagrade';
    if (correct >= 1 && correct <= 2) return 'Pin';
    if (correct === 3) return 'Multitool ili oznaka za prtljag';
    if (correct === 4) return 'Kodee';
    if (correct >= 5) return 'Šolja';
    return 'Nema nagrade';
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = {prizeForCorrectAnswers};
  else window.BoothBaitPrizes = {prizeForCorrectAnswers};
})();