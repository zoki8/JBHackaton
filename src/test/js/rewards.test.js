const test = require('node:test');
const assert = require('node:assert/strict');
const {prizeForCorrectAnswers} = require('../../main/resources/static/rewards.js');

test('match correct answers map to the advertised booth prizes', () => {
  assert.equal(prizeForCorrectAnswers(0), 'Nema nagrade');
  assert.equal(prizeForCorrectAnswers(1), 'Pin');
  assert.equal(prizeForCorrectAnswers(2), 'Pin');
  assert.equal(prizeForCorrectAnswers(3), 'Multitool ili oznaka za prtljag');
  assert.equal(prizeForCorrectAnswers(4), 'Kodee');
  assert.equal(prizeForCorrectAnswers(5), 'Šolja');
  assert.equal(prizeForCorrectAnswers(6), 'Šolja');
});

test('invalid answer counts cannot award a prize', () => {
  assert.equal(prizeForCorrectAnswers(-1), 'Nema nagrade');
  assert.equal(prizeForCorrectAnswers(1.5), 'Nema nagrade');
});