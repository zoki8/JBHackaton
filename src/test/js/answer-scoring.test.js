const test = require('node:test');
const assert = require('node:assert/strict');
const {POINTS, recordAnswer, recordTimeout, pointsForAnswer} = require('../../main/resources/static/answer-scoring.js');

test('answers are counted by the selected answer index, not its displayed text', () => {
  const player = {correct: 0, wrong: 0, tech: 0, fast: 0};
  assert.equal(recordAnswer(player, 0, 'tech', 1), true);
  assert.equal(recordAnswer(player, 1, 'shortcut', 3), false);
  assert.deepEqual(player, {correct: 1, wrong: 1, tech: 1, fast: 1});
});

test('a timed-out question counts as wrong, not as unanswered', () => {
  const player = {correct: 2, wrong: 0, tech: 1, fast: 1};
  recordTimeout(player);
  assert.deepEqual(player, {correct: 2, wrong: 1, tech: 1, fast: 1});
});

test('only fast correct answers award a 25 point bonus', () => {
  assert.equal(pointsForAnswer(true, 'tech', 1.5), 125);
  assert.equal(pointsForAnswer(true, 'tech', 3), 100);
  assert.equal(pointsForAnswer(true, 'shortcut', 1.5), 125);
  assert.equal(pointsForAnswer(true, 'shortcut', 3), 100);
  assert.equal(pointsForAnswer(false, 'tech', 1), POINTS.wrong);
});