(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const pin = () => { try { return sessionStorage.getItem('boothbait-admin-pin') || ''; } catch (_) { return ''; } };
  const fields = [
    {key: 'dur', label: 'Trajanje meča (sekunde)', type: 'number', min: 30, max: 300, step: 10},
    {key: 'mode', label: 'Mod igre', type: 'select', options: [['classic', 'Klasik'], ['review', 'Code Review']]},
    {key: 'qTime', label: 'Vreme za odgovor (sekunde)', type: 'number', min: 3, max: 10, step: 1},
    {key: 'aiLevel', label: 'Težina Junie (1–3)', type: 'number', min: 1, max: 3, step: 1},
    {key: 'every', label: 'Simbol na svakih (sekunde)', type: 'number', min: 4, max: 30, step: 1},
    {key: 'speed', label: 'Brzina paka', type: 'number', min: .6, max: 1.6, step: .1},
    {key: 'goal', label: 'Širina gola', type: 'number', min: 120, max: 260, step: 10},
    {key: 'taunt', label: 'Junie provocira (ragebait)', type: 'checkbox'},
    {key: 'rewardPin', label: 'Pin od ukupno poena', type: 'number', min: 0, max: 10000, step: 10},
    {key: 'rewardStickers', label: 'Nalepnice od ukupno poena', type: 'number', min: 0, max: 10000, step: 10},
    {key: 'rewardPen', label: 'Hemijska od ukupno poena', type: 'number', min: 0, max: 10000, step: 10},
    {key: 'rewardMug', label: 'Šolja od ukupno poena', type: 'number', min: 0, max: 10000, step: 10},
  ];
  const symbolKeys = ['air', 'steer', 'junie', 'idea', 'kotlin', 'pycharm', 'webstorm', 'bug'];
  let boardRows = [];
  let gameConfig = BoothBaitPrizes.DEFAULT_THRESHOLDS;
  let gameUrls = [];
  let selectedGameUrl = '';

  async function api(path, options = {}) {
    const response = await fetch(path, {cache: 'no-store', ...options, headers: {'Content-Type': 'application/json', 'X-Admin-Pin': pin(), ...(options.headers || {})}});
    const body = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
    if (!response.ok) throw new Error(body?.error || `HTTP ${response.status}`);
    return body;
  }
  function buildForm(config) {
    gameConfig = {...config, ...BoothBaitPrizes.normalizeThresholds(config)};
    const form = $('config-form');
    const controls = fields.map(field => {
      const label = `<label for="cfg-${field.key}">${field.label}</label>`;
      if (field.type === 'select') return `${label}<select id="cfg-${field.key}" name="${field.key}">${field.options.map(([value, name]) => `<option value="${value}">${name}</option>`).join('')}</select>`;
      if (field.type === 'checkbox') return `${label}<input id="cfg-${field.key}" name="${field.key}" type="checkbox">`;
      return `${label}<input id="cfg-${field.key}" name="${field.key}" type="number" min="${field.min}" max="${field.max}" step="${field.step}">`;
    });
    controls.push('<span class="muted">JetBrains proizvodi na terenu</span><div class="symbols">' + symbolKeys.map(key => `<label><input type="checkbox" name="symbol-${key}"> ${key === 'junie' ? 'Rider / Junie' : key === 'idea' ? 'IntelliJ IDEA' : key[0].toUpperCase() + key.slice(1)}</label>`).join('') + '</div>');
    form.innerHTML = controls.join('');
    fields.forEach(field => {
      const input = form.elements.namedItem(field.key);
      if (field.type === 'checkbox') input.checked = !!gameConfig[field.key];
      else input.value = gameConfig[field.key];
    });
    symbolKeys.forEach(key => { form.elements.namedItem(`symbol-${key}`).checked = gameConfig.symbols?.[key] !== false; });
    renderBoard(boardRows);
  }
  function readForm() {
    const payload = {};
    fields.forEach(field => {
      const input = $('config-form').elements.namedItem(field.key);
      payload[field.key] = field.type === 'checkbox' ? input.checked : field.type === 'number'
        ? field.key.startsWith('reward') ? Math.round(Number(input.value)) : Number(input.value)
        : input.value;
    });
    payload.symbols = Object.fromEntries(symbolKeys.map(key => [key, $('config-form').elements.namedItem(`symbol-${key}`).checked]));
    return payload;
  }
  function renderStats(stats) {
    const answers = stats.correct + stats.wrong;
    const cards = [
      ['Mečeva', stats.matches], ['Pobede nad Junie', `${stats.matches ? Math.round(stats.wins * 100 / stats.matches) : 0}%`],
      ['Golovi igrač : Junie', `${stats.goalsPlayer} : ${stats.goalsJunie}`], ['Tačni odgovori', `${answers ? Math.round(stats.correct * 100 / answers) : 0}%`],
      ['Tehničkih tačno', stats.tech], ['Prosek poena', stats.matches ? Math.round(stats.points / stats.matches) : 0],
      ['Rekord', stats.best],
    ];
    $('stats').innerHTML = cards.map(([label, value]) => `<div class="card"><strong>${value}</strong><span>${label}</span></div>`).join('');
  }
  function renderBoard(entries) {
    boardRows = entries || [];
    $('leaderboard').innerHTML = boardRows.length
      ? `<table><thead><tr><th>#</th><th>Nadimak</th><th>Mod</th><th>Poeni</th><th>Tačno</th><th>Nagrada</th></tr></thead><tbody>${boardRows.map(row => `<tr><td>${row.rank}</td><td>${escapeHtml(row.nick)}</td><td>${row.mode === 'review' ? 'Code Review' : 'Klasik'}</td><td>${row.points}</td><td>${row.correct ?? 0}</td><td>${rewardFor(row)}</td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">Još nema rezultata.</p>';
    $('prize-info').textContent = `Svaki meč ima zaseban red. Nagrada se računa po ukupnim poenima: pin ${gameConfig.rewardPin}+, nalepnice ${gameConfig.rewardStickers}+, hemijska ${gameConfig.rewardPen}+, šolja ${gameConfig.rewardMug}+; pragovi važe za nove mečeve.`;
  }
  function rewardFor(row) {
    return row.prize || BoothBaitPrizes.prizeForPoints(row.points ?? 0, gameConfig);
  }
  function renderGameAccess(urls) {
    gameUrls = Array.isArray(urls) ? urls : [];
    const select = $('game-url');
    const qr = $('game-qr');
    const link = $('game-link');
    const message = $('game-qr-message');
    const selected = gameUrls.includes(select.value) ? select.value : gameUrls[0];
    select.replaceChildren(...gameUrls.map(url => new Option(url, url)));
    select.hidden = gameUrls.length < 2;

    if (!selected) {
      selectedGameUrl = '';
      qr.hidden = true;
      qr.removeAttribute('src');
      link.hidden = true;
      message.textContent = 'Nema dostupne mrežne adrese. Uključi Wi‑Fi ili hotspot na laptopu.';
      return;
    }

    select.value = selected;
    link.href = `${selected}/`;
    link.hidden = false;
    message.textContent = 'Otvori kameru telefona i skeniraj QR kod.';
    if (selected !== selectedGameUrl) {
      selectedGameUrl = selected;
      const qrUrl = new URL('/api/qr', window.location.origin);
      qrUrl.searchParams.set('url', selected);
      qr.src = qrUrl;
      qr.hidden = false;
    }
  }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char])); }
  async function refresh(loadConfig = false) {
    const [stats, leaderboard, status] = await Promise.all([
      api('/api/stats'), api('/api/leaderboard'), api('/api/status'),
    ]);
    renderStats(stats); renderBoard(leaderboard.entries);
    renderGameAccess(status.urls);
    if (loadConfig) buildForm(await api('/api/config'));
    // Stari server (pokrenut pre izmena koda) ne vraća `correct`/`prize`; tada bi admin tiho prikazao 0 i „Nema nagrade“.
    const outdated = (leaderboard.entries || []).some(row => !('correct' in row) || !('prize' in row));
    $('admin-connection').textContent = `${status.tablets} tablet(a) aktivno · ${status.day}${outdated ? ' · ⚠ SERVER JE ZASTAREO: restartuj BoothBait' : ''}`;
    $('server-info').textContent = `Runda ${status.round} · link za tablet: ${status.urls.join(' · ') || 'uključi hotspot'}`;
  }
  function showDashboard() {
    $('login').hidden = true; $('dashboard').hidden = false;
    refresh(true).catch(error => { $('admin-connection').textContent = error.message; });
    window.setInterval(() => refresh().catch(error => { $('admin-connection').textContent = `Server nedostupan · ${error.message}`; }), 3000);
  }
  $('pin-form').addEventListener('submit', async event => {
    event.preventDefault();
    try {
      sessionStorage.setItem('boothbait-admin-pin', $('pin').value);
      await api('/api/admin/auth', {method: 'POST'}); showDashboard(); $('login-error').textContent = '';
    } catch (error) { sessionStorage.removeItem('boothbait-admin-pin'); $('login-error').textContent = error.message; }
  });
  $('save-config').addEventListener('click', async () => {
    $('config-message').textContent = 'Čuvam podešavanja…';
    try { await api('/api/config', {method: 'PUT', body: JSON.stringify(readForm())}); $('config-message').textContent = 'Sačuvano · važi od sledećeg meča.'; await refresh(true); }
    catch (error) { $('config-message').textContent = error.message; }
  });
  $('reset-config').addEventListener('click', async () => {
    try { await api('/api/config/reset', {method: 'POST'}); $('config-message').textContent = 'Podešavanja su vraćena · važe od sledećeg meča.'; await refresh(true); }
    catch (error) { $('config-message').textContent = error.message; }
  });
  $('new-round').addEventListener('click', async () => {
    if (!window.confirm('Pokrenuti novu rundu na svim tabletima?')) return;
    try { await api('/api/round', {method: 'POST'}); await refresh(); }
    catch (error) { $('admin-connection').textContent = error.message; }
  });
  $('clear-board').addEventListener('click', async () => {
    if (!window.confirm('Obrisati današnju rang listu? Statistika mečeva ostaje sačuvana.')) return;
    try { await api('/api/leaderboard', {method: 'DELETE'}); await refresh(); }
    catch (error) { $('admin-connection').textContent = error.message; }
  });
  $('logout').addEventListener('click', () => { sessionStorage.removeItem('boothbait-admin-pin'); window.location.reload(); });
  $('game-url').addEventListener('change', () => renderGameAccess(gameUrls));
  if (pin()) { $('pin').value = pin(); showDashboard(); }
})();