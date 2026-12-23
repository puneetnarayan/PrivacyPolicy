// Navigation and page furniture: sidebar, header, messages, sections, theme.
// Holds no astrology. ui.js calls initShell() once, refreshShell() whenever
// the loaded chart changes, and onTabShown() whenever the page changes.

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "1970-06-02" -> "02-Jun-1970"
function shortDate(isoDate) {
  const [y, m, d] = isoDate.split('-');
  return `${d}-${MONTHS_SHORT[Number(m) - 1]}-${y}`;
}

function initShell() {
  const root = document.documentElement;
  el('appVersion').textContent = 'Version ' + INSTALLED_VERSION.replace(/\.0$/, '');
  const remember = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* private browsing */ } };
  const recall = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };

  // Pinned open by default; folds to icons by choice, or when space is short.
  const applyNav = () => {
    const saved = recall('kpNavFolded');
    root.classList.toggle('nav-rail', innerWidth > 700 && (saved === null ? innerWidth < 1000 : saved === 'yes'));
  };
  applyNav();
  window.addEventListener('resize', applyNav);
  el('navCollapseBtn').addEventListener('click', () => {
    remember('kpNavFolded', root.classList.contains('nav-rail') ? 'no' : 'yes');
    applyNav();
  });
  el('navOpenBtn').addEventListener('click', () => { root.classList.add('nav-open'); document.querySelector('.tab-button.active').focus(); });
  el('navBackdrop').addEventListener('click', () => root.classList.remove('nav-open'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') root.classList.remove('nav-open'); });

  el('themeBtn').addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    remember('kpTheme', root.dataset.theme);
  });

  document.querySelectorAll('.subtab').forEach(b => b.addEventListener('click', () => { showSection(b.dataset.sub); scrollTo(0, 0); }));
  document.querySelector('.subtabs').addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const all = [...document.querySelectorAll('.subtab')];
    const next = all[(all.indexOf(document.activeElement) + step + all.length) % all.length];
    next.focus();
    next.click();
  });

  // Messages show on every page. Problems stay until closed or replaced.
  // Nothing pops up until the person has done something.
  let acted = false, timer;
  ['pointerdown', 'keydown'].forEach(type => document.addEventListener(type, () => { acted = true; }, { capture: true, once: true }));
  el('toastClose').addEventListener('click', () => { el('toast').hidden = true; });
  new MutationObserver(() => {
    const text = el('statusMsg').textContent;
    const problem = /^(Enter|Select|Choose a|Add at|Please|Load\/|Failed|Error|Timezone error|Run "|Horary number must)/.test(text);
    el('toast').classList.toggle('problem', problem);
    el('toast').hidden = !acted || !text;
    clearTimeout(timer);
    if (!problem) timer = setTimeout(() => { el('toast').hidden = true; }, 6000);
  }).observe(el('statusMsg'), { childList: true, characterData: true, subtree: true });

  // The address keeps the page name, so Back and Refresh work as expected.
  window.addEventListener('hashchange', showTabFromAddress);
  document.querySelector('#content').addEventListener('input', () => refreshNativeBar());

  // Long pages get links to their parts, rebuilt when the content changes.
  let pending;
  new MutationObserver(() => { clearTimeout(pending); pending = setTimeout(renderJumpBar, 120); })
    .observe(el('content'), { childList: true, subtree: true });
  new ResizeObserver(() => root.style.setProperty('--header-height', el('topbar').offsetHeight + 'px')).observe(el('topbar'));
}

function showTabFromAddress() {
  const id = 'tab' + location.hash.slice(2);
  const panel = document.getElementById(id);
  if (panel && panel.classList.contains('tab-panel') && !panel.classList.contains('active')) switchTab(id);
}

function showSection(id) {
  document.querySelectorAll('.subpanel').forEach(p => p.classList.toggle('active', p.id === id));
  document.querySelectorAll('.subtab').forEach(b => {
    b.classList.toggle('active', b.dataset.sub === id);
    b.setAttribute('aria-selected', b.dataset.sub === id);
    b.tabIndex = b.dataset.sub === id ? 0 : -1;
    if (b.dataset.sub === id) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  renderJumpBar();
}

function onTabShown(tabId) {
  const button = document.querySelector(`.tab-button[data-tab="${tabId}"]`);
  document.querySelectorAll('.tab-button').forEach(b => b === button ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const name = button.querySelector('.nav-label').textContent;
  el('pageTitle').textContent = name;
  el('pageGroup').textContent = button.closest('.nav-group').querySelector('.nav-heading').textContent;
  document.title = `${name} - KP Astrology Analyzer`;
  document.documentElement.classList.remove('nav-open');
  const address = '#/' + tabId.slice(3);
  if (location.hash !== address && (location.hash || tabId !== 'tabMain')) location.hash = address;
  scrollTo(0, 0);
  renderJumpBar();
}

function jumpTargets() {
  return [...document.querySelectorAll('.tab-panel.active :is(h2, h3), .tab-panel.active #eventVerdictOutput .verdict-grade')].filter(h => h.offsetParent && h.textContent.trim());
}

function renderJumpBar() {
  const bar = el('jumpBar');
  const targets = jumpTargets();
  const wanted = targets.length > 2 && el('content').scrollHeight > innerHeight * 1.4;
  const names = wanted ? targets.map(h => h.textContent.trim().replace(/ \([^)]*\)$/, '')) : [];
  if (bar.dataset.names === names.join('|')) return; // live pages redraw every second
  bar.dataset.names = names.join('|');
  bar.hidden = !wanted;
  bar.replaceChildren(...names.map((name, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name.length > 34 ? name.slice(0, 32) + '…' : name;
    b.addEventListener('click', () => { const h = jumpTargets()[i]; if (h) h.scrollIntoView({ behavior: 'smooth' }); });
    return b;
  }));
}

// --- Who is loaded, on every page ---
function refreshShell() {
  refreshNativeBar();
  renderChartSummary();
}

function refreshNativeBar() {
  const chart = buildMethodologyChartData();
  const bar = el('nativeBar');
  if (!chart) {
    bar.innerHTML = '<span class="stale">No chart loaded.</span> <button type="button" class="link-button" data-go="subBirth">Enter birth details</button>';
  } else {
    const parts = [];
    const matches = lastGeneratedBirthInputs === birthInputsText();
    if (state.autoGenerated && matches) {
      const name = loadedNativeName();
      if (name) parts.push(`<strong>${escapeHtml(name)}</strong>`);
      parts.push(`<span>Born <strong>${shortDate(el('birthLocalDate').value)}, ${el('birthLocalTime').value.slice(0, 5)}</strong></span>`);
      parts.push(`<span>${escapeHtml(el('birthLat').value)}, ${escapeHtml(el('birthLon').value)}</span>`);
    } else {
      parts.push(`<span class="stale">${state.autoGenerated ? 'Birth details changed. Press Generate to update the chart.' : 'Uploaded or edited chart'}</span>`);
    }
    const f = chartFacts(chart);
    if (f.asc) parts.push(`<span>Ascendant <strong>${escapeHtml(f.asc.sign)}</strong></span>`);
    if (f.moon) parts.push(`<span>Moon <strong>${escapeHtml(f.moon.sign)}</strong></span>`);
    if (f.period) parts.push(`<span>Dasha now <strong>${f.lords}</strong></span>`);
    parts.push('<button type="button" class="link-button" data-go="subBirth">Change</button>');
    bar.innerHTML = parts.join('');
  }
  wireGoButtons(bar);
}

function chartFacts(chart) {
  const period = lastResults.dasha ? findActivePeriod(lastResults.dasha, new Date()) : null;
  return {
    asc: chart.cusps.find(c => Number(c.house) === 1),
    moon: chart.planets.find(p => p.name === 'Moon'),
    period,
    lords: period ? [period.mahadasha, period.antardasha, period.pratyantardasha].filter(Boolean).join(' / ') : ''
  };
}

// Buttons that lead to another page (data-go="tab...") or section ("sub...").
function wireGoButtons(box) {
  box.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.go;
    switchTab(id.startsWith('sub') ? 'tabMain' : id);
    if (id.startsWith('sub')) showSection(id);
  }));
}

function renderChartSummary() {
  const box = el('chartSummary');
  const chart = buildMethodologyChartData();
  if (!chart) { box.innerHTML = ''; return; }
  const f = chartFacts(chart);
  const tile = (label, value, more) => `<div class="summary-tile"><div class="muted">${label}</div><div class="value">${value}</div><div class="muted">${more}</div></div>`;
  const lordsText = x => `${escapeHtml(x.nakshatra || '')} · star ${escapeHtml(x.starLord || '?')}, sub ${escapeHtml(x.subLord || '?')}`;
  const tiles = [];
  if (f.asc) tiles.push(tile('Ascendant', escapeHtml(f.asc.sign), lordsText(f.asc)));
  if (f.moon) tiles.push(tile('Moon', escapeHtml(f.moon.sign), lordsText(f.moon)));
  if (f.period) {
    const until = range => { const p = dashaLocalParts(range.end), two = n => String(n).padStart(2, '0'); return shortDate(`${p.year}-${two(p.month)}-${two(p.day)}`); };
    tiles.push(tile('Mahadasha now', f.period.mahadasha, `until ${until(f.period.mahadashaRange)}`));
    if (f.period.antardasha) tiles.push(tile('Antardasha now', f.period.antardasha, `until ${until(f.period.antardashaRange)}`));
  }
  const counts = {};
  Object.keys(VERDICT_EVENTS).forEach(key => {
    const v = currentVerdict(key);
    if (v) counts[v.grade.label] = { n: (counts[v.grade.label] || { n: 0 }).n + 1, css: v.grade.css };
  });
  const chips = VERDICT_GRADES.filter(g => counts[g.label]).map(g => `<span class="grade-chip ${counts[g.label].css}">${counts[g.label].n} ${g.label}</span>`).join('');
  box.innerHTML = `<h2>Chart at a glance</h2><div class="summary-tiles">${tiles.join('')}</div>` +
    (chips ? `<p style="margin-bottom:4px;">Verdicts for ${Object.keys(VERDICT_EVENTS).length} life events:</p><div class="grade-chips">${chips}</div>` : '') +
    `<div class="controls"><button type="button" data-go="tabEventVerdict">See event verdicts</button><button type="button" data-go="tabClientReading">Prepare client reading</button>` +
    `<button type="button" data-go="tabCharts">View charts</button><button type="button" data-go="tabDashaLevels">Dasha periods</button><button type="button" data-go="subPlanets">Check planets and cusps</button></div>`;
  wireGoButtons(box);
}
