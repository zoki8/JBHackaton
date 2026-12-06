const test = require('node:test');
const assert = require('node:assert/strict');
const {prizeForPoints, normalizeThresholds, DEFAULT_THRESHOLDS} = require('../../main/resources/static/rewards.js');

const thresholds = DEFAULT_THRESHOLDS;

test('total match points determine the booth prize at each threshold', () => {
  assert.equal(prizeForPoints(99, thresholds), 'Nema nagrade');
  assert.equal(prizeForPoints(100, thresholds), 'Pin');
  assert.equal(prizeForPoints(200, thresholds), 'Pin');
  assert.equal(prizeForPoints(299, thresholds), 'Pin');
  assert.equal(prizeForPoints(300, thresholds), 'Nalepnice');
  assert.equal(prizeForPoints(399, thresholds), 'Nalepnice');
  assert.equal(prizeForPoints(400, thresholds), 'Hemijska olovka');
  assert.equal(prizeForPoints(499, thresholds), 'Hemijska olovka');
  assert.equal(prizeForPoints(500, thresholds), 'Šolja');
});

test('a prize is based on points even when the player has zero correct answers', () => {
  assert.equal(prizeForPoints(180, thresholds), 'Pin');
});

test('missing thresholds fall back to the scaled defaults instead of becoming blank', () => {
  assert.deepEqual(normalizeThresholds({}), DEFAULT_THRESHOLDS);
  assert.deepEqual(normalizeThresholds({rewardPin: 120}), {...DEFAULT_THRESHOLDS, rewardPin: 120});
  assert.equal(prizeForPoints(230, {rewardPin: 100}), 'Pin');
});

test('valid custom thresholds are retained and invalid ordering falls back safely', () => {
  const custom = {rewardPin: 50, rewardStickers: 150, rewardPen: 250, rewardMug: 350};
  assert.deepEqual(normalizeThresholds(custom), custom);
  assert.deepEqual(normalizeThresholds({rewardPin: 500}), DEFAULT_THRESHOLDS);
});

test('invalid scores cannot award a prize', () => {
  assert.equal(prizeForPoints(-1, thresholds), 'Nema nagrade');
  assert.equal(prizeForPoints(1.5, thresholds), 'Nema nagrade');
});