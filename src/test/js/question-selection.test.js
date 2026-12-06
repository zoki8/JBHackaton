const assert = require('node:assert/strict');
const test = require('node:test');
const questions = require('../../main/resources/static/questions.json');
const QuestionSelection = require('../../main/resources/static/question-selection.js');

function select(topic, random = () => 0) {
  return QuestionSelection.select(questions, topic, [], [], random);
}

test('offers all available language and AI topics alongside all-questions mode', () => {
  const available = QuestionSelection.topics(questions).map(topic => topic.value);
  assert.ok(available.includes('all'));
  assert.ok(available.includes('tech:AI agenti'));
  assert.ok(available.includes('tech:Java'));
  assert.ok(available.includes('tech:Kotlin'));
  assert.ok(available.includes('shortcuts'));
});

test('gives each specialist topic enough questions for variety', () => {
  const categories = ['AI agenti', 'SQL', 'Inspekcije', 'IntelliJ', 'Refaktor', 'Air'];
  for (const category of categories) {
    assert.ok(questions.tech.filter(question => question.cat === category).length >= 10, `${category} should have at least 10 questions`);
  }
});

test('every selectable technical area has at least ten questions', () => {
  const categories = [...new Set(questions.tech.map(question => question.cat))];
  for (const category of categories) {
    assert.ok(questions.tech.filter(question => question.cat === category).length >= 10, `${category} should have at least 10 questions`);
  }
});

test('selected AI and language topics only return questions from that category', () => {
  assert.equal(select('tech:AI agenti').category, 'Tech · AI agenti');
  assert.equal(select('tech:Java').category, 'Tech · Java');
  assert.equal(select('tech:Kotlin').category, 'Tech · Kotlin');
});

test('Air and JetBrains shortcut selections return their question types', () => {
  assert.ok(['Air', 'Tech · Air'].includes(select('air').category));
  assert.equal(select('shortcuts').type, 'shortcut');
});

test('Air topic does not repeat bank questions while unused questions remain', () => {
  const lastTech = [], lastShortcut = [], lastAir = [];
  const airCount = questions.air.length + questions.tech.filter(question => question.cat === 'Air').length;
  const picked = Array.from({length: airCount}, () =>
    QuestionSelection.select(questions, 'air', lastTech, lastShortcut, () => 0, lastAir));
  assert.equal(new Set(picked.map(question => question.text)).size, airCount);
});

test('selected technical areas avoid repeats until every question was asked', () => {
  const category = 'Web';
  const lastTech = [], lastShortcut = [], count = questions.tech.filter(question => question.cat === category).length;
  const picked = Array.from({length: count}, () =>
    QuestionSelection.select(questions, `tech:${category}`, lastTech, lastShortcut, () => 0));
  assert.equal(new Set(picked.map(question => question.text)).size, count);
});

test('shortcut questions do not repeat until the whole bank was asked', () => {
  const lastTech = [], lastShortcut = [], count = questions.shortcuts.length;
  const picked = Array.from({length: count}, () =>
    QuestionSelection.select(questions, 'shortcuts', lastTech, lastShortcut, () => 0));
  assert.equal(new Set(picked.map(question => question.text)).size, count);
});

test('all-topic mode uses a fixed mix after the player selects all topics', () => {
  assert.equal(select('all', () => 0).type, 'air');
  assert.equal(select('all', () => .3).type, 'tech');
  assert.equal(select('all', () => .8).type, 'shortcut');
});

test('a wrong answer is never marked as the correct answer in the returned question', () => {
  const question = select('tech:Kotlin');
  assert.notEqual(question.answers[0], question.answers[1]);
});

test('the first displayed answer is correct for technical, Air, and shortcut questions', () => {
  const technical = select('tech:Kotlin');
  assert.equal(technical.answers[0], questions.tech.find(entry => entry.q === technical.text).right);

  const air = select('air');
  assert.equal(air.answers[0], questions.air.find(entry => entry.q === air.text).right);

  const shortcut = select('shortcuts');
  const [keys, action] = shortcut.explain.replace(/\.$/, '').split(' — ');
  assert.ok([keys, action].includes(shortcut.answers[0]));
});