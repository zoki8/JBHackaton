(() => {
  'use strict';

  function topics(bank) {
    const categories = [...new Set((bank.tech || []).map(entry => entry.cat).filter(category => category && category !== 'Air'))]
      .sort((a, b) => a.localeCompare(b, 'sr'));
    return [
      {value: 'all', label: 'Sve teme'},
      ...categories.map(category => ({value: `tech:${category}`, label: category})),
      {value: 'air', label: 'Air'},
      {value: 'shortcuts', label: 'JetBrains prečice'},
    ];
  }

  function pick(list, random) {
    return list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  }

  function select(bank, topic, lastTech, lastShortcut, random = Math.random, lastAir = []) {
    const techEntries = (bank.tech || []).map((entry, i) => ({...entry, i}));
    const shortcuts = bank.shortcuts || [];
    const isAirTopic = topic === 'air';
    const selectedCategory = topic?.startsWith('tech:') ? topic.slice(5) : null;
    let kind;
    if (topic === 'shortcuts') kind = 'shortcuts';
    else if (isAirTopic) kind = 'air';
    else if (selectedCategory) kind = 'tech';
    else {
      const roll = random();
      kind = roll < .1 ? 'air' : roll < .65 ? 'tech' : 'shortcuts';
    }

    if (kind === 'tech') {
      const entries = selectedCategory ? techEntries.filter(entry => entry.cat === selectedCategory) : techEntries;
      if (!entries.length) return select(bank, 'all', lastTech, lastShortcut, random, lastAir);
      let pool = entries.filter(entry => !lastTech.includes(entry.i));
      if (!pool.length) pool = entries;
      const entry = pick(pool, random);
      lastTech.push(entry.i);
      return {text: entry.q, answers: [entry.right, entry.wrong], explain: entry.explain, category: `Tech · ${entry.cat}`, type: 'tech'};
    }

    if (kind === 'air') {
      const airQuestions = [...(bank.air || []).map((entry, i) => ({entry, category: 'Air', type: 'air', source: 'air', i}))];
      if (isAirTopic) airQuestions.push(...techEntries.filter(entry => entry.cat === 'Air').map(entry => ({entry, category: 'Tech · Air', type: 'tech', source: 'tech', i: entry.i})));
      if (!airQuestions.length) return select(bank, 'all', lastTech, lastShortcut, random, lastAir);
      let pool = airQuestions.filter(entry => entry.source === 'tech' ? !lastTech.includes(entry.i) : !lastAir.includes(entry.i));
      if (!pool.length) pool = airQuestions;
      const {entry, category, type, source, i} = pick(pool, random);
      if (source === 'tech') lastTech.push(i);
      else lastAir.push(i);
      return {text: entry.q, answers: [entry.right, entry.wrong], explain: entry.explain, category, type};
    }

    if (!shortcuts.length) return select(bank, 'all', lastTech, lastShortcut, random, lastAir);
    let pool = shortcuts.map((entry, i) => ({...entry, i})).filter(entry => !lastShortcut.includes(entry.i));
    if (!pool.length) pool = shortcuts.map((entry, i) => ({...entry, i}));
    const entry = pick(pool, random);
    const alternatives = shortcuts.filter(other => other.keys !== entry.keys);
    const other = alternatives.length ? pick(alternatives, random) : entry;
    lastShortcut.push(entry.i);
    const forward = random() < .6;
    return forward
      ? {text: `Prečica za: ${entry.action}?`, answers: [entry.keys, other.keys], explain: `${entry.keys} — ${entry.action}.`, category: entry.top15 ? 'Top prečica' : 'Prečica', type: 'shortcut'}
      : {text: `Šta radi ${entry.keys}?`, answers: [entry.action, other.action], explain: `${entry.keys} — ${entry.action}.`, category: entry.top15 ? 'Top prečica' : 'Prečica', type: 'shortcut'};
  }

  const api = {topics, select};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.QuestionSelection = api;
})();