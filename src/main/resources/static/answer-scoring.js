(() => {
  'use strict';

  const POINTS = Object.freeze({correct: 100, wrong: -20, fast: 25});

  function recordAnswer(player, answerIndex, type, elapsed) {
    if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 1) return false;
    const correct = answerIndex === 0;
    if (correct) {
      player.correct++;
      if (type === 'tech') player.tech++;
      if (elapsed < 2) player.fast++;
    } else player.wrong++;
    return correct;
  }

  function recordTimeout(player) { player.wrong++; }
  function pointsForAnswer(correct, type, elapsed) {
    if (!correct) return POINTS.wrong;
    return POINTS.correct + (elapsed < 2 ? POINTS.fast : 0);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = {POINTS, recordAnswer, recordTimeout, pointsForAnswer};
  else window.BoothBaitAnswerScoring = {POINTS, recordAnswer, recordTimeout, pointsForAnswer};
})();