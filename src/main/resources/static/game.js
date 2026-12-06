(() => {
  'use strict';

  const W = 1000, H = 560, PLAYER_R = 34, PUCK_R = 17;
  const SYM = {
    air: {c: ['#7B61FF', '#FF318C'], icon: 'air', name: 'Air · tri paka'},
    steer: {c: ['#FC801D', '#FDB60D'], icon: 'toolbox', name: 'Steer · usmeri pak'},
    junie: {c: ['#DD1265', '#FDB60D'], icon: 'junie', name: 'Junie · AI golman'},
    idea: {c: ['#087CFA', '#FE315D'], icon: 'intellij-idea', name: 'IntelliJ IDEA · putanja'},
    kotlin: {c: ['#7F52FF', '#E54857'], icon: 'kotlin', name: 'Kotlin · turbo'},
    pycharm: {c: ['#21D789', '#FCF84A'], icon: 'pycharm', name: 'PyCharm · navođenje'},
    webstorm: {c: ['#07C3F2', '#FCF84A'], icon: 'webstorm', name: 'WebStorm · veća palica'},
    bug: {c: ['#DB5C5C', '#6B2B2B'], icon: 'youtrack', name: 'YouTrack · obrnute kontrole'},
  };
  const POWER_ICONS = Object.fromEntries(Object.entries(SYM).map(([key, symbol]) => {
    const image = new Image();
    image.src = `/icons/${symbol.icon}.svg`;
    return [key, image];
  }));
  const DEFAULT_CONFIG = {dur: 90, mode: 'classic', qTime: 5, aiLevel: 2, every: 12, speed: 1, goal: 180, taunt: true, rewardPin: 100, rewardStickers: 300, rewardPen: 400, rewardMug: 500, symbols: Object.fromEntries(Object.keys(SYM).map(key => [key, true]))};
  const $ = id => document.getElementById(id);
  const ANSWER_POINTS = BoothBaitAnswerScoring.POINTS;
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const courtCanvas = document.createElement('canvas');
  courtCanvas.width = W; courtCanvas.height = H;
  const courtCtx = courtCanvas.getContext('2d');
  const portraitQuery = window.matchMedia('(orientation: portrait)');
  const touchDisplay = window.matchMedia('(pointer: coarse)').matches;
  let portrait = portraitQuery.matches, cachedGoal = null;
  if (portraitQuery.addEventListener) portraitQuery.addEventListener('change', event => { portrait = event.matches; });
  else portraitQuery.addListener(event => { portrait = event.matches; });
  const view = {scale: 1, ratio: 1};
  const safe = {
    get(key, fallback = null) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} },
  };
  const deviceId = safe.get('boothbait-device') || (() => {
    const id = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`).slice(0, 64);
    safe.set('boothbait-device', id);
    return id;
  })();
  let config = {...DEFAULT_CONFIG, ...safe.get('boothbait-config', {})};
  config.symbols = {...DEFAULT_CONFIG.symbols, ...(config.symbols || {})};
  let bank = safe.get('boothbait-questions', null), selectedQuestionTopic = safe.get('boothbait-question-topic', 'all');
  let round = null, cfgVer = null, serverOnline = false, phase = 'menu', startToken = 0;
  let paddles = [], pucks = [], effects = {}, effectOwners = {}, item = null, remaining = config.dur;
  let question = null, questionStart = 0, questionLeft = 0, questionAnswered = false, questionResolve = null, questionTimer = null, serveTimer = null;
  let lastTech = [], lastShortcut = [], lastAir = [], matchId = null, matchResult = null, pointerIds = new Set();
  let muted = false, lastFrame = performance.now(), symbolClock = 0, healthClock = 0, hudClock = 0, bubbleClock = 5, bubble = null, lastHud = '', flushingPending = false;

  function localBoard() { return safe.get(`boothbait-board-${new Date().toLocaleDateString('sv-SE')}`, []); }
  function saveLocalBoard(entries) { safe.set(`boothbait-board-${new Date().toLocaleDateString('sv-SE')}`, entries); }
  function pending() { const rows = safe.get('boothbait-pending', []); return Array.isArray(rows) ? rows : []; }
  function setOnline(value) {
    serverOnline = value;
    $('connection').innerHTML = `<i class="dot${value ? '' : ' off'}"></i>${value ? 'povezano' : 'offline · lokalni režim'}`;
    $('local-hint').textContent = value ? 'Rezultati se čuvaju na rang listi štanda.' : 'Igra radi offline; rezultat će se poslati kada se veza vrati.';
  }
  async function api(path, options = {}) {
    const response = await fetch(path, {...options, headers: {'Content-Type': 'application/json', ...(options.headers || {})}, cache: 'no-store'});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.status === 204 ? null : response.json();
  }
  async function fetchWithTimeout(path, timeout = 1800) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeout);
    try { return await api(path, {signal: controller.signal}); } finally { clearTimeout(timer); }
  }
  async function loadBank() {
    try {
      bank = await fetchWithTimeout('/api/questions');
      safe.set('boothbait-questions', bank);
    } catch (_) {
      if (!bank) {
        try { bank = await fetchWithTimeout('/questions.json'); safe.set('boothbait-questions', bank); } catch (_) {}
      }
    }
    if (!bank || !bank.tech?.length || !bank.shortcuts?.length || !bank.air?.length) {
      bank = {
        tech: [{cat: 'Java', q: '`1 + 2 + "a"` ispisuje…', right: '3a', wrong: '12a', explain: 'Sabiranje se prvo izvršava sleva nadesno.'}],
        shortcuts: [{keys: 'Alt+Enter', action: 'Brze popravke', top15: true}, {keys: 'Shift Shift', action: 'Traži svuda', top15: true}],
        air: [{q: 'JetBrains Air pokreće više agenata paralelno?', right: 'Tačno', wrong: 'Netačno', explain: 'Sesije agenata rade odvojeno.'}],
      };
    }
    populateQuestionTopics();
  }
  function populateQuestionTopics() {
    const select = $('question-topic'), topics = QuestionSelection.topics(bank);
    const preferred = selectedQuestionTopic || select.value || 'all';
    select.replaceChildren(...topics.map(topic => {
      const option = document.createElement('option'); option.value = topic.value; option.textContent = topic.label; return option;
    }));
    selectedQuestionTopic = topics.some(topic => topic.value === preferred) ? preferred : 'all';
    select.value = selectedQuestionTopic; safe.set('boothbait-question-topic', selectedQuestionTopic);
  }
  async function refreshConfig() {
    try {
      const remote = await fetchWithTimeout('/api/config');
      config = {...DEFAULT_CONFIG, ...remote, symbols: {...DEFAULT_CONFIG.symbols, ...(remote.symbols || {})}};
      safe.set('boothbait-config', config);
      $('mode-label').textContent = config.mode === 'review' ? 'Code Review' : 'Klasik';
      return true;
    } catch (_) {
      config = {...DEFAULT_CONFIG, ...safe.get('boothbait-config', {}), symbols: {...DEFAULT_CONFIG.symbols, ...(safe.get('boothbait-config', {}).symbols || {})}};
      return false;
    }
  }
  function resize() {
    view.ratio = Math.min(window.devicePixelRatio || 1, touchDisplay ? 1.25 : 2);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * view.ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * view.ratio));
    view.scale = canvas.width / W;
  }
  new ResizeObserver(resize).observe(canvas);

  let audioContext = null;
  function playTone(frequency, duration, type = 'sine') {
    if (muted) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audioContext = audioContext || new Audio();
      if (audioContext.state === 'suspended') void audioContext.resume();
      const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
      oscillator.type = type; oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.08, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
      oscillator.connect(gain); gain.connect(audioContext.destination);
      oscillator.start(); oscillator.stop(audioContext.currentTime + duration);
    } catch (_) {}
  }
  function say(text) { bubble = {text, expires: performance.now() + 3200}; }
  function sayRandom(lines) { say(lines[Math.floor(Math.random() * lines.length)]); }

  function createPaddle(side) {
    return {side, x: side ? W - 120 : 120, y: H / 2, tx: side ? W - 120 : 120, ty: H / 2, vx: 0, vy: 0, score: 0, correct: 0, wrong: 0, tech: 0, fast: 0, symbols: 0, saves: 0, maxHit: 0, targetY: H / 2, targetPuck: null, aimOffset: 0, seen: 0};
  }
  function reset() {
    paddles = [createPaddle(0), createPaddle(1)];
    pucks = []; effects = {}; effectOwners = {}; item = null; bubble = null; bubbleClock = 5; remaining = config.dur; symbolClock = config.every;
    updateHud();
  }
  function shuffled(list) { return list.map(value => [Math.random(), value]).sort((a, b) => a[0] - b[0]).map(pair => pair[1]); }
  function formattedQuestion(text) {
    const fragment = document.createDocumentFragment();
    text.split(/(`[^`]+`)/g).forEach(part => {
      if (part.startsWith('`') && part.endsWith('`')) {
        const code = document.createElement('span'); code.className = 'question-code'; code.textContent = part.slice(1, -1); fragment.append(code);
      } else fragment.append(document.createTextNode(part));
    });
    return fragment;
  }
  function chooseQuestion() {
    return QuestionSelection.select(bank, selectedQuestionTopic, lastTech, lastShortcut, Math.random, lastAir);
  }
  function askQuestion(tag, onAnswer) {
    if (questionTimer) window.clearTimeout(questionTimer);
    questionTimer = null;
    question = chooseQuestion(); questionStart = performance.now(); questionLeft = config.qTime; questionAnswered = false; questionResolve = onAnswer; phase = 'question';
    question.tag = tag;
    $('question-tag').textContent = `${tag} · ${question.category}`;
    $('question-tag').classList.toggle('tech', question.type === 'tech');
    $('question-text').replaceChildren(formattedQuestion(question.text));
    $('question-result').textContent = '';
    $('question-explanation').textContent = '';
    $('question-time').max = config.qTime; $('question-time').value = config.qTime;
    $('question-options').replaceChildren(...shuffled([0, 1]).map(index => {
      const button = document.createElement('button'); button.textContent = question.answers[index]; button.dataset.answer = String(index);
      if (question.type === 'shortcut') button.classList.add('keyboard');
      button.addEventListener('click', () => answerQuestion(index)); return button;
    }));
    $('question-screen').hidden = false;
  }
  function answerQuestion(index) {
    if (phase !== 'question' || questionAnswered) return;
    questionAnswered = true;
    const elapsed = (performance.now() - questionStart) / 1000;
    const correct = BoothBaitAnswerScoring.recordAnswer(paddles[0], index, question.type, elapsed);
    const buttons = [...$('question-options').querySelectorAll('button')];
    buttons.forEach(button => { button.disabled = true; if (button.dataset.answer === '0') button.classList.add('correct'); if (button.dataset.answer === String(index) && !correct) button.classList.add('wrong'); });
    if (correct) {
      const earned = BoothBaitAnswerScoring.pointsForAnswer(correct, question.type, elapsed);
      const bonuses = [elapsed < 2 && `brz odgovor +${ANSWER_POINTS.fast}`].filter(Boolean);
      $('question-result').textContent = `Tačno · +${earned} poena · ${paddles[0].correct} ukupno${bonuses.length ? ` · ${bonuses.join(' · ')}` : ''}!`;
      sayRandom(['Tačno. Green check — lep posao.', 'Ovaj odgovor ide pravo u main.', 'U redu, priznajem: to je bio čist commit.']);
      playTone(680, .12);
    } else {
      $('question-result').textContent = `Netačno · ${paddles[0].correct} tačnih ukupno · −${Math.abs(ANSWER_POINTS.wrong)} poena`;
      playTone(220, .2, 'sawtooth');
      if (config.taunt) sayRandom(['Pao na review — probamo Alt+Enter?', 'Jesi li ovaj odgovor testirao pre commita?', 'Da otvorim issue ili vidiš grešku sam?']);
    }
    $('question-explanation').textContent = question.explain;
    questionTimer = window.setTimeout(() => {
      questionTimer = null;
      if (phase !== 'question') return;
      $('question-screen').hidden = true;
      if (questionResolve) questionResolve(correct);
      questionResolve = null;
    }, 3000);
  }
  function questionTimeout() {
    if (phase !== 'question' || questionAnswered) return;
    questionAnswered = true; BoothBaitAnswerScoring.recordTimeout(paddles[0]);
    $('question-result').textContent = question.tag.includes('Code Review')
      ? `Isteklo · ${paddles[0].correct} tačnih ukupno · −${Math.abs(ANSWER_POINTS.wrong)} poena · gol je poništen`
      : `Isteklo · ${paddles[0].correct} tačnih ukupno · −${Math.abs(ANSWER_POINTS.wrong)} poena · servira Junie`;
    $('question-explanation').textContent = question.explain;
    [...$('question-options').querySelectorAll('button')].forEach(button => { button.disabled = true; if (button.dataset.answer === '0') button.classList.add('correct'); });
    questionTimer = window.setTimeout(() => {
      questionTimer = null;
      if (phase !== 'question') return;
      $('question-screen').hidden = true; if (questionResolve) questionResolve(false); questionResolve = null;
    }, 1200);
  }
  function startServe(server) {
    const serveSpeed = 600 * config.speed;
    pucks = [{x: server === 0 ? W * .35 : server === 1 ? W * .65 : W / 2, y: H / 2, vx: server === 0 ? serveSpeed : server === 1 ? -serveSpeed : (Math.random() < .5 ? serveSpeed : -serveSpeed), vy: (Math.random() - .5) * 360 * config.speed, owner: null, cooldown: [0, 0], slow: 0}];
    phase = 'play';
  }
  function nextServe(server = null) {
    pucks = []; paddles.forEach((p, i) => { p.x = p.tx = i ? W - 120 : 120; p.y = p.ty = H / 2; });
    if (config.mode === 'classic') askQuestion('Pitanje pre servisa', correct => startServe(correct ? 0 : 1));
    else startServe(server);
  }
  async function startMatch() {
    if (phase !== 'menu' && phase !== 'end') return;
    const token = ++startToken; phase = 'loading';
    await refreshConfig();
    await loadBank();
    if (token !== startToken) return;
    lastTech = []; lastShortcut = []; lastAir = [];
    reset(); matchId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    matchResult = null; $('start-screen').hidden = true; $('end-screen').hidden = true;
    $('mode-label').textContent = config.mode === 'review' ? 'Code Review' : 'Klasik';
    sayRandom(config.taunt
      ? ['Odbrana testirana ili pravo u production?', 'Je l’ taj commit prošao bar jedan test?', 'Spreman ili da ti otvorim issue unapred?']
      : ['Junie iz JetBrains Air-a. Hajde da vidimo kako ti radi odbrana.', 'Spremna za meč. Ja donosim AI, ti donesi dobar commit.', 'Junie ovde — obećavam da ću ovaj meč pregledati pažljivije od tvog poslednjeg pull requesta.']);
    nextServe(null);
  }
  function basePoints(player) { return player.score * 100 + player.correct * ANSWER_POINTS.correct + player.fast * ANSWER_POINTS.fast + player.symbols * 20 + player.saves * 10 + player.wrong * ANSWER_POINTS.wrong; }
  function points(player) { return Math.max(0, basePoints(player) + (player.won ? 150 : 0)); }
  function finishMatch() {
    if (phase === 'end') return;
    if (serveTimer) window.clearTimeout(serveTimer);
    serveTimer = null;
    phase = 'end'; pucks = []; effects = {}; effectOwners = {}; item = null;
    const player = paddles[0], junie = paddles[1], playerPoints = Math.max(0, basePoints(player)), juniePoints = Math.max(0, basePoints(junie));
    player.won = player.score > junie.score || (player.score === junie.score && playerPoints > juniePoints);
    const draw = player.score === junie.score && playerPoints === juniePoints;
    $('end-title').textContent = player.score === junie.score && playerPoints === juniePoints ? 'Nerešeno sa Junie!' : player.won ? 'Pobedio si Junie!' : 'Junie je pobedila. Probaj opet!';
    $('end-subtitle').textContent = `Konačan rezultat: ${player.score} : ${junie.score} · ${config.mode === 'review' ? 'Code Review' : 'Klasik'}`;
    const goalDifference = player.score - junie.score;
    $('end-commentary').textContent = draw
      ? config.taunt ? 'Nerešeno? Da zovemo još jednog agenta za review?' : 'Nerešeno — nijedan od nas nije dobio merge approve. Revanš?'
      : player.won
        ? goalDifference >= 3 ? 'Čist sweep. Junie traži revanš, a ovaj commit ide pravo u main. GG!' : 'Pobeda je pobeda — lep meč. Junie traži revanš.'
        : config.taunt
          ? goalDifference <= -3 ? 'Junie je zatvorila issue — da vratim tvoju odbranu na review?' : 'Junie uzima rundu — želiš li još jedan refactor?'
          : 'Dobar meč — sledeći pokušaj može da prebaci build u zeleno.';
    const score = points(player), prize = BoothBaitPrizes.prizeForPoints(score, config);
    $('match-stats').innerHTML = [
      ['Golovi ×100', `${player.score} · ${player.score * 100}`], [`Tačno ×${ANSWER_POINTS.correct}`, `${player.correct} · ${player.correct * ANSWER_POINTS.correct}`],
      ['Tehnička pitanja tačno', player.tech], [`Brzo ×${ANSWER_POINTS.fast}`, `${player.fast} · ${player.fast * ANSWER_POINTS.fast}`],
      ['Simboli ×20', `${player.symbols} · ${player.symbols * 20}`], ['Odbrane ×10', `${player.saves} · ${player.saves * 10}`],
      ['Pobeda bonus', player.won ? '+150' : '0'], ['Netačni ×−20', `${player.wrong} · −${player.wrong * 20}`],
      ['UKUPNO JetBrainer poena', score], ['Tačnih odgovora', `${player.correct} / ${player.correct + player.wrong}`], ['Nagrada za poene', prize],
    ].map(([label, value]) => `<div class="stat"><b>${value}</b><small>${label}</small></div>`).join('');
    matchResult = {id: matchId, nick: '', mode: config.mode, goalsPlayer: player.score, goalsJunie: junie.score, correct: player.correct, wrong: player.wrong, tech: player.tech, fast: player.fast, symbols: player.symbols, saves: player.saves, win: player.won, rewardPin: config.rewardPin, rewardStickers: config.rewardStickers, rewardPen: config.rewardPen, rewardMug: config.rewardMug, prize, points: score, ts: Date.now()};
    $('save-result').textContent = 'Unesi nadimak i sačuvaj rezultat na rang-listu.';
    $('nickname').value = safe.get('boothbait-nick', ''); $('end-screen').hidden = false;
  }
  function queueMatch(result) {
    const rows = pending().filter(row => row.id !== result.id); rows.push(result); safe.set('boothbait-pending', rows);
  }
  async function flushPending() {
    if (flushingPending) return;
    flushingPending = true;
    try {
      for (const result of pending()) {
        if (!result.nick?.trim()) continue;
        try {
          const response = await api('/api/match', {method: 'POST', body: JSON.stringify(result)});
          safe.set('boothbait-pending', pending().filter(row => row.id !== result.id));
          setOnline(true);
          if (matchResult?.id === result.id) $('save-result').textContent = response.rank ? `Sačuvano · mesto ${response.rank}. na listi.` : 'Rezultat je stigao na server.';
          await refreshLeaderboard();
        } catch (_) {
          setOnline(false);
          if (matchResult?.id === result.id) $('save-result').textContent = 'Sačuvano na ovom uređaju; sinhronizovaće se kada se veza vrati.';
          break;
        }
      }
    } finally {
      flushingPending = false;
    }
  }
  async function submitResult() {
    if (!matchResult) return;
    const nick = $('nickname').value.trim().replace(/[<>"'`&\p{Cc}]/gu, '').slice(0, 16);
    if (!nick) { $('save-result').textContent = 'Unesi nadimak za rang listu.'; $('nickname').focus(); return; }
    safe.set('boothbait-nick', nick);
    const submitted = {...matchResult, nick}; matchResult = submitted; queueMatch(submitted);
    const rows = localBoard().filter(row => row.id !== submitted.id);
    rows.push(submitted);
    rows.sort((a, b) => b.points - a.points || a.ts - b.ts);
    const ranked = rows.slice(0, 20).map((row, index) => ({...row, rank: index + 1}));
    saveLocalBoard(ranked); renderLeaderboard(ranked);
    $('save-result').textContent = 'Čuvam rezultat…'; await flushPending();
    if (pending().some(row => row.id === submitted.id)) $('save-result').textContent = 'Sačuvano na ovom uređaju; sinhronizovaće se kada se veza vrati.';
  }
  function renderTop2(rows) {
    const box = $('top2'), top = (rows || []).slice(0, 2);
    box.hidden = !top.length;
    box.replaceChildren(...top.map((row, i) => {
      const line = document.createElement('div');
      const rank = document.createElement('span'), nick = document.createElement('span'), pts = document.createElement('span');
      rank.className = 'r'; rank.textContent = `#${i + 1}`; nick.textContent = row.nick; pts.className = 'pts'; pts.textContent = row.points ?? 0;
      line.append(rank, nick, pts); return line;
    }));
  }
  async function refreshLeaderboard() {
    try {
      const data = await fetchWithTimeout('/api/leaderboard');
      saveLocalBoard(data.entries || []); renderLeaderboard(data.entries || []); renderTop2(data.entries); setOnline(true);
    } catch (_) { renderLeaderboard(localBoard()); renderTop2(localBoard()); }
  }
  function renderLeaderboard(rows) {
    $('leaderboard-content').innerHTML = rows.length
      ? `<table class="list"><thead><tr><th>#</th><th>Nadimak</th><th>Mod</th><th>Poeni</th><th>Tačno / nagrada</th></tr></thead><tbody>${rows.slice(0, 20).map((row, i) => { const correct = row.correct ?? 0, score = row.points ?? row.s ?? 0; return `<tr><td class="rank">${row.rank || i + 1}</td><td>${escapeHtml(row.nick)}</td><td>${row.mode === 'review' ? 'Review' : 'Klasik'}</td><td>${score}</td><td>${correct} · ${escapeHtml(row.prize || BoothBaitPrizes.prizeForPoints(score))}</td></tr>`; }).join('')}</tbody></table>`
      : '<p class="muted">Rang lista je prazna. Budi prvi!</p>';
  }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char])); }
  function showLeaderboard() { renderLeaderboard(localBoard()); $('leaderboard-screen').hidden = false; void refreshLeaderboard(); }
  function hideLeaderboard() { $('leaderboard-screen').hidden = true; }
  function stopMatch() {
    startToken++;
    if (questionTimer) window.clearTimeout(questionTimer);
    if (serveTimer) window.clearTimeout(serveTimer);
    questionTimer = null; serveTimer = null; questionResolve = null; phase = 'menu';
    pucks = []; effects = {}; effectOwners = {}; $('question-screen').hidden = true; $('end-screen').hidden = true; $('start-screen').hidden = false;
    $('local-hint').textContent = 'Runda je resetovana. Dodirni za početak.';
  }
  function setTarget(event) {
    const rect = canvas.getBoundingClientRect();
    const portrait = window.matchMedia('(orientation: portrait)').matches;
    let x = portrait ? (rect.bottom - event.clientY) / rect.height * W : (event.clientX - rect.left) / rect.width * W;
    let y = portrait ? (event.clientX - rect.left) / rect.width * H : (event.clientY - rect.top) / rect.height * H;
    if (x > W / 2 && event.pointerType !== 'mouse') return;
    if (effects.bug && effectOwners.bug === 0) { x = W / 2 - x; y = H - y; }
    paddles[0].tx = Math.max(PLAYER_R, Math.min(W / 2 - PLAYER_R, x));
    paddles[0].ty = Math.max(PLAYER_R, Math.min(H - PLAYER_R, y));
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') event.preventDefault();
    pointerIds.add(event.pointerId);
    try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
    setTarget(event);
  });
  canvas.addEventListener('pointermove', event => { if (pointerIds.has(event.pointerId) || event.pointerType === 'mouse') setTarget(event); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(name => canvas.addEventListener(name, event => pointerIds.delete(event.pointerId)));
  function reflectedY(y, vy, time) {
    const minY = PUCK_R, span = H - 2 * PUCK_R, period = span * 2;
    let position = (y - minY + vy * time) % period;
    if (position < 0) position += period;
    return minY + (position <= span ? position : period - position);
  }
  function aiMove(dt) {
    const ai = paddles[1], level = Math.max(1, Math.min(3, Number(config.aiLevel) || 2));
    const speed = [430, 620, 790][level - 1], reaction = [.5, .3, .16][level - 1], error = [95, 55, 24][level - 1];
    const interceptX = W - 120 - PLAYER_R - PUCK_R;
    let target = null;
    let targetTime = Infinity;
    for (const puck of pucks) {
      if (puck.vx <= 40 || puck.x > W - PUCK_R) continue;
      const time = Math.max(0, (interceptX - puck.x) / puck.vx);
      if (time < targetTime) { target = puck; targetTime = time; }
    }
    if (target) {
      if (ai.targetPuck !== target) {
        ai.targetPuck = target;
        ai.aimOffset = (Math.random() - .5) * error;
        ai.seen = 0;
      }
      ai.seen += dt;
      if (ai.seen >= reaction) ai.targetY = Math.max(PLAYER_R, Math.min(H - PLAYER_R, reflectedY(target.y, target.vy, targetTime) + ai.aimOffset));
    } else { ai.targetPuck = null; ai.seen = 0; ai.targetY = H / 2; }
    ai.tx = W - 120; ai.ty = ai.targetY;
    const dx = ai.tx - ai.x, dy = ai.ty - ai.y, distance = Math.hypot(dx, dy), step = speed * dt, oldX = ai.x, oldY = ai.y;
    if (distance) { ai.x += dx * Math.min(1, step / distance); ai.y += dy * Math.min(1, step / distance); }
    ai.vx = (ai.x - oldX) / Math.max(dt, .001); ai.vy = (ai.y - oldY) / Math.max(dt, .001);
  }
  function collide(puck, paddle, radius, side) {
    const dx = puck.x - paddle.x, dy = puck.y - paddle.y, distance = Math.hypot(dx, dy) || 1;
    if (distance >= PUCK_R + radius) return;
    const nx = dx / distance, ny = dy / distance;
    puck.x = paddle.x + nx * (PUCK_R + radius); puck.y = paddle.y + ny * (PUCK_R + radius);
    const relative = (puck.vx - paddle.vx) * nx + (puck.vy - paddle.vy) * ny;
    if (relative < 0) {
      puck.vx -= 1.9 * relative * nx; puck.vy -= 1.9 * relative * ny;
      if (puck.cooldown[side] <= 0) {
        const speed = Math.hypot(puck.vx, puck.vy); paddle.maxHit = Math.max(paddle.maxHit, speed);
        if ((side === 0 && puck.vx < -50 && puck.x < W / 3) || (side === 1 && puck.vx > 50 && puck.x > W * 2 / 3)) paddle.saves++;
        puck.cooldown[side] = .15;
        playTone(320 + Math.min(speed, 900) * .2, .035, 'triangle');
      }
      puck.owner = side;
    }
  }
  function goal(side) {
    pucks = []; item = null;
    playTone(180, .35, 'triangle');
    if (side === 0) sayRandom(['Lep šut. Čist commit, bez merge konflikata.', 'Okej, ovaj potez zaslužio je green check.', 'Dobro odigrano — taj gol je prošao code review.']);
    else sayRandom(config.taunt
      ? ['Ovo je bila odbrana ili otvoren pull request?', 'Je l’ golman na pauzi ili bez testova?', 'Da otvorim issue za ovu odbranu?']
      : ['Gol za mene. Sledeći servis je tvoj izazov.', 'Ovaj potez mi je prošao inspection.', 'Junie uzima poen — dobar pokušaj!']);
    if (config.mode === 'review' && side === 0) {
      phase = 'pause'; askQuestion('Code Review · gol mora da prođe review', approved => {
        if (approved) paddles[0].score++;
        say(approved ? 'Review approved — gol je zvanično u main.' : 'Changes requested — gol je vraćen na doradu.');
        updateHud(); phase = 'pause';
        serveTimer = window.setTimeout(() => { serveTimer = null; if (phase === 'pause') nextServe(1 - side); }, 700);
      });
    } else {
      paddles[side].score++; updateHud(); phase = 'pause';
      serveTimer = window.setTimeout(() => { serveTimer = null; if (phase === 'pause') nextServe(1 - side); }, 700);
    }
  }
  function activate(type, puck, ownerOverride = null) {
    const owner = ownerOverride ?? puck.owner ?? 0;
    if (owner === null || !SYM[type]) return;
    paddles[owner].symbols++; item = null;
    if (type === 'air') { pucks = [-.4, 0, .4].map(angle => ({x: puck.x, y: puck.y, vx: (owner ? -1 : 1) * Math.cos(angle) * 620 * config.speed, vy: Math.sin(angle) * 620 * config.speed, owner, cooldown: [0, 0], slow: 0})); }
    if (type === 'kotlin') { effects.kotlin = 5; effectOwners.kotlin = owner; pucks.forEach(ball => { ball.vx *= 1.6; ball.vy *= 1.6; }); }
    if (type === 'webstorm') { effects.webstorm = 6; effectOwners.webstorm = owner; }
    if (type === 'bug') { effects.bug = 4; effectOwners.bug = 1 - owner; }
    if (type === 'steer') { effects.steer = 3; effectOwners.steer = owner; }
    if (type === 'junie') { effects.junie = 5; effectOwners.junie = owner; }
    if (type === 'idea') { effects.idea = 6; effectOwners.idea = owner; }
    if (type === 'pycharm') { effects.pycharm = 4; effectOwners.pycharm = owner; }
    playTone(840, .18, 'triangle');
    if (owner === 1) sayRandom(config.taunt
      ? [`${SYM[type].name.split(' · ')[0]} uz mene — je l’ to fer?`, `Moć aktivirana. Hoćeš revanš već sad?`]
      : [`${SYM[type].name.split(' · ')[0]} aktiviran. Ovo zovem produktivnim workflow-om.`, `Junie + ${SYM[type].name.split(' · ')[0]} — baš i nije fer, zar ne?`]);
  }
  function collectPowerup(type, puck) {
    item = null;
    if (puck.owner === 1) { activate(type, puck, 1); return; }
    askQuestion(`Bonus · ${SYM[type].name.split(' · ')[0]}`, correct => {
      if (correct) {
        activate(type, puck, 0);
        sayRandom(['Tačan odgovor — moć otključana!', 'Bonus prošao review. Moć je tvoja.', 'Znanje aktivirano. Junie, pripremi se!']);
      } else say('Netačno — bonus moć ostaje zaključana.');
      phase = 'play';
    });
  }
  function update(dt) {
    if (bubble && bubble.expires <= performance.now()) bubble = null;
    if (phase === 'question' && !questionAnswered) {
      questionLeft -= dt; $('question-time').value = Math.max(0, questionLeft);
      if (questionLeft <= 0) questionTimeout();
      return;
    }
    if (phase !== 'play') return;
    bubbleClock -= dt;
    if (!bubble && bubbleClock <= 0) {
      const lead = paddles[0].score - paddles[1].score;
      const lines = config.taunt
        ? lead > 0 ? ['Vodiš? Je l’ CI već potvrdio rezultat?', 'Zatvaraš issue ili čekaš još jedan gol?']
          : lead < 0 ? ['Ovo ti je plan igre ili merge conflict?', 'Da ti pokrenem inspection nad odbranom?']
            : ['Nerešeno? Da tražim review od drugog agenta?', 'Čekamo li gol ili konačnu odluku CI-ja?']
        : ['Pratim rezultat. Sledeći potez je tvoj.', 'Dobar meč — hajde da vidimo šta kaže konačni build.'];
      sayRandom(lines);
      bubbleClock = 6 + Math.random() * 3;
    }
    remaining -= dt;
    if (remaining <= 0) { finishMatch(); return; }
    for (const [key, time] of Object.entries(effects)) { effects[key] = time - dt; if (effects[key] <= 0) { delete effects[key]; delete effectOwners[key]; } }
    if (!item && Object.values(config.symbols).some(Boolean)) {
      symbolClock -= dt;
      if (symbolClock <= 0) {
        const types = Object.keys(SYM).filter(key => config.symbols[key]);
        item = {type: types[Math.floor(Math.random() * types.length)], x: W / 2 + (Math.random() - .5) * 120, y: 70 + Math.random() * (H - 140)};
        symbolClock = config.every;
      }
    }
    const player = paddles[0], dx = player.tx - player.x, dy = player.ty - player.y, distance = Math.hypot(dx, dy), step = 1800 * dt;
    const oldX = player.x, oldY = player.y, fraction = distance > step ? step / distance : 1;
    player.x += dx * fraction; player.y += dy * fraction;
    player.vx = (player.x - oldX) / Math.max(dt, .001); player.vy = (player.y - oldY) / Math.max(dt, .001);
    aiMove(dt);
    const maxSpeed = 1700 * config.speed * (effects.kotlin ? 1.6 : 1), friction = Math.pow(.96, dt);
    for (const puck of [...pucks]) {
      puck.cooldown[0] -= dt; puck.cooldown[1] -= dt;
      const cornerX = puck.x < 55 ? 1 : puck.x > W - 55 ? -1 : 0, cornerY = puck.y < 55 ? 1 : puck.y > H - 55 ? -1 : 0;
      if (cornerX && cornerY) { puck.vx += cornerX * 900 * dt; puck.vy += cornerY * 900 * dt; }
      if (effects.steer) puck.vy += Math.max(-1800, Math.min(1800, (paddles[effectOwners.steer].ty - puck.y) * 5)) * dt;
      if (Math.hypot(puck.vx, puck.vy) < 35) { puck.slow += dt; if (puck.slow > 1.5) { puck.vx += puck.x < W / 2 ? 220 : -220; puck.slow = 0; } } else puck.slow = 0;
      if (effects.pycharm) {
        const targetGoal = effectOwners.pycharm === 0 ? W : 0;
        puck.vy += Math.max(-1000, Math.min(1000, (H / 2 - puck.y) * 3)) * dt;
        puck.vx += Math.max(-500, Math.min(500, (targetGoal - puck.x) * .5)) * dt;
      }
      puck.x += puck.vx * dt; puck.y += puck.vy * dt; puck.vx *= friction; puck.vy *= friction;
      for (const paddle of paddles) collide(puck, paddle, effects.webstorm && effectOwners.webstorm === paddle.side ? PLAYER_R * 1.4 : PLAYER_R, paddle.side);
      if (effects.junie) {
        const side = effectOwners.junie, goalie = {x: side ? W - 62 : 62, y: H / 2 + (puck.y - H / 2) * .6, vx: 0, vy: 0, maxHit: 0, saves: 0};
        collide(puck, goalie, 28, side);
      }
      if (puck.y < PUCK_R) { puck.y = PUCK_R; puck.vy = Math.abs(puck.vy) * .97; }
      if (puck.y > H - PUCK_R) { puck.y = H - PUCK_R; puck.vy = -Math.abs(puck.vy) * .97; }
      const speed = Math.hypot(puck.vx, puck.vy); if (speed > maxSpeed) { puck.vx *= maxSpeed / speed; puck.vy *= maxSpeed / speed; }
      const mouth = Math.abs(puck.y - H / 2) < config.goal / 2;
      if (puck.x < PUCK_R && !mouth) { puck.x = PUCK_R; puck.vx = Math.abs(puck.vx) * .9; }
      if (puck.x > W - PUCK_R && !mouth) { puck.x = W - PUCK_R; puck.vx = -Math.abs(puck.vx) * .9; }
      if (puck.x < -PUCK_R) { goal(1); return; }
      if (puck.x > W + PUCK_R) { goal(0); return; }
      if (item && Math.hypot(puck.x - item.x, puck.y - item.y) < PUCK_R + 20) {
        collectPowerup(item.type, puck);
        if (phase !== 'play') return;
      }
    }
  }
  function draw(now) {
    if (cachedGoal !== config.goal) drawCourt();
    ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
    ctx.drawImage(courtCanvas, 0, 0);
    drawBranding();
    if (item) {
      const symbol = SYM[item.type], icon = POWER_ICONS[item.type];
      const pulse = Math.sin(now / 180) * 1.5;
      ctx.save(); ctx.shadowColor = symbol.c[0]; ctx.shadowBlur = 22; ctx.fillStyle = symbol.c[0]; ctx.beginPath(); ctx.arc(item.x, item.y, 24 + pulse, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#f7f8fa'; ctx.beginPath(); ctx.arc(item.x, item.y, 19 + pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(item.x, item.y, 22 + pulse, 0, Math.PI * 2); ctx.stroke();
      if (icon.complete && icon.naturalWidth) {
        ctx.translate(item.x, item.y);
        if (portrait) ctx.rotate(Math.PI / 2);
        ctx.drawImage(icon, -16, -16, 32, 32);
      }
      ctx.restore();
    }
    for (const paddle of paddles) {
      const color = paddle.side ? '#ff318c' : '#3574f0', radius = effects.webstorm && effectOwners.webstorm === paddle.side ? PLAYER_R * 1.4 : PLAYER_R;
      ctx.fillStyle = `${color}55`; ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(paddle.x, paddle.y, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffffffaa'; ctx.beginPath(); ctx.arc(paddle.x, paddle.y, 12, 0, Math.PI * 2); ctx.fill();
    }
    if (effects.junie) {
      const side = effectOwners.junie, x = side ? W - 62 : 62, target = pucks[0]?.y ?? H / 2;
      ctx.fillStyle = side ? '#ff318c77' : '#3574f077'; ctx.strokeStyle = side ? '#ff318c' : '#3574f0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, H / 2 + (target - H / 2) * .6, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    for (const puck of pucks) {
      if (effects.idea && effectOwners.idea === puck.owner) { ctx.save(); ctx.setLineDash([8, 8]); ctx.strokeStyle = '#087cfa99'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(puck.x, puck.y); ctx.lineTo(puck.x + puck.vx * .35, puck.y + puck.vy * .35); ctx.stroke(); ctx.restore(); }
      ctx.fillStyle = '#111214'; ctx.beginPath(); ctx.arc(puck.x, puck.y, PUCK_R, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#ff318c'; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = '800 9px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (portrait) { ctx.save(); ctx.translate(puck.x, puck.y); ctx.rotate(Math.PI / 2); ctx.fillText('Air', 0, 0); ctx.restore(); }
      else ctx.fillText('Air', puck.x, puck.y);
    }
    drawBubble(now);
  }
  function drawCourt() {
    const base = courtCtx.createLinearGradient(0, 0, W, H);
    base.addColorStop(0, '#202228'); base.addColorStop(.5, '#1e1f22'); base.addColorStop(1, '#222027');
    courtCtx.fillStyle = base; courtCtx.fillRect(0, 0, W, H);
    courtCtx.strokeStyle = '#dfe1e50a'; courtCtx.lineWidth = 1;
    for (let y = 28; y < H; y += 28) { courtCtx.beginPath(); courtCtx.moveTo(0, y); courtCtx.lineTo(W, y); courtCtx.stroke(); }
    for (let x = 40; x < W; x += 40) { courtCtx.beginPath(); courtCtx.moveTo(x, 0); courtCtx.lineTo(x, H); courtCtx.stroke(); }
    const glow = (x, color) => {
      const gradient = courtCtx.createRadialGradient(x, H / 2, 0, x, H / 2, 280);
      gradient.addColorStop(0, `${color}38`); gradient.addColorStop(1, `${color}00`);
      courtCtx.fillStyle = gradient; courtCtx.fillRect(x ? W / 2 : 0, 0, W / 2, H);
    };
    glow(0, '#3574F0'); glow(W, '#FF318C');
    courtCtx.strokeStyle = '#dfe1e52b'; courtCtx.lineWidth = 2; courtCtx.beginPath(); courtCtx.moveTo(W / 2, 0); courtCtx.lineTo(W / 2, H); courtCtx.stroke(); courtCtx.beginPath(); courtCtx.arc(W / 2, H / 2, 82, 0, Math.PI * 2); courtCtx.stroke();
    courtCtx.strokeStyle = '#dfe1e51a'; courtCtx.lineWidth = 2; courtCtx.strokeRect(5, 5, W - 10, H - 10);
    for (const [x, color] of [[0, '#3574f0'], [W, '#ff318c']]) { courtCtx.strokeStyle = `${color}88`; courtCtx.lineWidth = 3; courtCtx.strokeRect(x ? W - 5 : 2, H / 2 - config.goal / 2, 3, config.goal); }
    cachedGoal = config.goal;
  }
  function drawBranding() {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    if (portrait) ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.arc(0, 0, 78, 0, Math.PI * 2);
    ctx.fillStyle = '#17191fe8'; ctx.fill();
    ctx.strokeStyle = '#dfe1e533'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = '800 70px "JetBrains Mono",ui-monospace,monospace'; ctx.fillStyle = '#dfe1e56b';
    const mark = ctx.measureText('JB');
    ctx.fillText('JB', (mark.actualBoundingBoxLeft - mark.actualBoundingBoxRight) / 2, -8 + (mark.actualBoundingBoxAscent - mark.actualBoundingBoxDescent) / 2);
    ctx.font = '700 10px "JetBrains Mono",ui-monospace,monospace'; ctx.fillStyle = '#ff318cbb';
    const wordmark = ctx.measureText('JETBRAINS');
    ctx.fillText('JETBRAINS', (wordmark.actualBoundingBoxLeft - wordmark.actualBoundingBoxRight) / 2, 35 + (wordmark.actualBoundingBoxAscent - wordmark.actualBoundingBoxDescent) / 2);
    ctx.restore();
  }
  function drawBubble(now) {
    if (!bubble || !paddles.length) return;
    const time = bubble.expires - now;
    if (time <= 0) { bubble = null; return; }
    ctx.save(); ctx.globalAlpha = Math.min(1, time / 250);
    ctx.font = '600 15px system-ui,sans-serif';
    const width = Math.min(330, ctx.measureText(bubble.text).width + 22), x = Math.max(8, Math.min(W - width - 8, paddles[1].x - width / 2));
    const y = paddles[1].y - PLAYER_R - 48 < 8 ? paddles[1].y + PLAYER_R + 10 : paddles[1].y - PLAYER_R - 44;
    const centerX = x + width / 2, centerY = y + 17;
    if (portrait) {
      ctx.translate(centerX, centerY); ctx.rotate(Math.PI / 2); ctx.translate(-centerX, -centerY);
    }
    ctx.fillStyle = '#2b2d30f2'; ctx.strokeStyle = '#ff318c'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x, y, width, 34, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#dfe1e5'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(bubble.text, x + 11, y + 17, width - 22); ctx.restore();
  }
  function updateHud() {
    if (!paddles.length) return;
    const seconds = Math.max(0, Math.ceil(remaining));
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    const chips = Object.entries(effects).map(([name, time]) => `${SYM[name]?.name || name} ${Math.ceil(time)}s`).join(' · ');
    const snapshot = `${paddles[0].score}|${paddles[1].score}|${clock}|${chips}`;
    if (snapshot === lastHud) return;
    lastHud = snapshot;
    $('player-score').textContent = paddles[0].score; $('junie-score').textContent = paddles[1].score;
    $('clock').textContent = clock; $('chips').textContent = chips;
  }
  function loop(now) {
    const dt = Math.min(.033, (now - lastFrame) / 1000); lastFrame = now;
    const steps = touchDisplay ? 2 : 4;
    for (let i = 0; i < steps; i++) update(dt / steps);
    draw(now);
    hudClock += dt;
    if (hudClock >= .1) { hudClock %= .1; updateHud(); }
    sendLive(dt);
    healthClock += dt;
    if (healthClock > 5) { healthClock = 0; void heartbeat(); }
    requestAnimationFrame(loop);
  }
  let liveClock = 0, liveBusy = false, liveSent = false;
  function sendLive(dt) {
    liveClock += dt;
    if (liveClock < .12 || liveBusy) return;
    liveClock = 0;
    const active = phase !== 'menu' && phase !== 'end' && phase !== 'loading' && paddles.length === 2;
    if (!active && !liveSent) return;
    const r = v => Math.round(v);
    const state = active
      ? {dev: deviceId, active: true, nick: safe.get('boothbait-nick', ''), phase, t: r(remaining), s: [paddles[0].score, paddles[1].score], p: paddles.map(p => [r(p.x), r(p.y)]), k: pucks.slice(0, 3).map(p => [r(p.x), r(p.y)]), i: item ? [r(item.x), r(item.y), item.type] : null, q: phase === 'question' && question ? question.text.slice(0, 160) : ''}
      : {dev: deviceId, active: false};
    liveSent = active; liveBusy = true;
    fetch('/api/live', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(state), cache: 'no-store'}).catch(() => {}).finally(() => { liveBusy = false; });
  }
  async function heartbeat() {
    try {
      const health = await fetchWithTimeout(`/api/health?dev=${encodeURIComponent(deviceId)}`);
      setOnline(true);
      if (round !== null && health.round !== round && phase !== 'menu' && phase !== 'end') stopMatch();
      if (cfgVer !== null && health.cfgVer !== cfgVer && phase === 'menu') void refreshConfig();
      round = health.round; cfgVer = health.cfgVer;
      void flushPending(); if (phase !== 'play') void refreshLeaderboard();
    } catch (_) { setOnline(false); void flushPending(); }
  }
  $('start-button').addEventListener('click', () => void startMatch());
  $('question-topic').addEventListener('change', event => {
    selectedQuestionTopic = event.target.value; safe.set('boothbait-question-topic', selectedQuestionTopic);
  });
  $('again-button').addEventListener('click', () => void startMatch());
  $('stop-button').addEventListener('click', stopMatch);
  $('submit-result').addEventListener('click', () => void submitResult());
  $('nickname').addEventListener('keydown', event => { if (event.key === 'Enter') void submitResult(); });
  $('end-leaderboard').addEventListener('click', showLeaderboard);
  $('admin-button').addEventListener('click', () => { window.location.href = '/admin'; });
  $('close-leaderboard').addEventListener('click', hideLeaderboard);
  $('fullscreen-button').addEventListener('click', () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else { const request = document.documentElement.requestFullscreen?.(); if (request) void request.catch(() => {}); }
  });
  $('sound-button').addEventListener('click', event => { muted = !muted; event.currentTarget.textContent = muted ? '🔇' : '🔊'; });
  window.addEventListener('online', () => { void heartbeat(); void flushPending(); });
  window.addEventListener('offline', () => setOnline(false));
  document.addEventListener('contextmenu', event => event.preventDefault());
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  resize(); reset(); renderLeaderboard(localBoard()); renderTop2(localBoard());
  void refreshConfig().then(heartbeat); void loadBank();
  window.setInterval(() => { void flushPending(); }, 5000);
  requestAnimationFrame(loop);
})();