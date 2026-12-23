// "When" part of the Event Verdict: ranks the dasha periods that can deliver
// an event the birth chart promises, then uses transits only to narrow the
// dates inside a period. Uses dasha.js, ephemeris.js and verdictEngine.js.
// No date is given for an event the chart denies or does not indicate.

const VERDICT_TIMING_LOGIC_TEXT = [
  ['When — Logic and Sequence'],
  [''],
  ['1. GATE: dates are given only if the verdict is "Promised" or "Promised, with obstacles" (for a bad event: "Risk shown" or "Risk, with protection"). A dasha cannot give what the chart does not promise.'],
  ['2. DASHA FIRST: every dasha / bhukti / antara period in the search range is tested. All three lords must signify at least one giving house (2, 7 or 11 for marriage), otherwise the period is dropped. For a bad event the giving houses are the risk houses, so a strong period is a bad one.'],
  ['3. FITNESS of each lord = how strongly it signifies the giving houses (levels A = 4, B = 3, C = 2, D = 1, full strength at 8) x the share of its links that give rather than deny.'],
  ['4. PERIOD SCORE = dasha lord 25%, bhukti lord 40%, antara lord 35%, multiplied by the share of the giving houses that the three lords cover together.'],
  ['5. TRANSITS NARROW: inside each period, Jupiter (30%), the Sun (30%), the bhukti lord (20%) and the antara lord (20%) are followed through the stars, and each counts by the fitness of the star\'s lord. The best two weeks are shown as the strongest stretch.'],
  ['6. FINAL SCORE = 80% period + 20% its best transit stretch, in steps of 5. 65+ Strong, 45-60 Moderate, 30-40 Weak. Anything lower is not shown.'],
  [''],
  ['What is KP and what is this app: joint periods of significators, and transits through their stars, are KP method. The percentages and cut-offs are this app\'s own.'],
  ['The strongest stretch is a pointer, not a predicted wedding date.']
];

const TIMING_WEIGHTS = { mahadasha: 0.25, antardasha: 0.40, pratyantardasha: 0.35 };
const TRANSIT_WEIGHTS = { jupiter: 0.3, sun: 0.3, antardasha: 0.2, pratyantardasha: 0.2 };
const TIMING_FULL_STRENGTH = 8;
const TIMING_PERIOD_SHARE = 0.8;
const TIMING_STRETCH_DAYS = 14;
const TIMING_BANDS = [
  { min: 65, label: 'Strong' },
  { min: 45, label: 'Moderate' },
  { min: 30, label: 'Weak' }
];
const DAY_MS = 86400000;

function addYearsUtc(date, years) {
  const d = new Date(date.getTime());
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return d;
}

// Fitness (0-1) of all nine planets for the event, with their houses.
function eventFitnessByPlanet(eventDef, planets, significators) {
  const map = {};
  planets.forEach(p => {
    const w = weighPlanetForEvent(p.name, eventDef, planets, significators);
    const sum = list => list.reduce((s, h) => s + VERDICT_LEVEL_WEIGHT[h.level], 0);
    const g = sum(w.giving), d = sum(w.denying);
    map[p.name] = { ...w, fitness: g ? Math.min(1, g / TIMING_FULL_STRENGTH) * (g / (g + d)) : 0 };
  });
  return map;
}

// Every dasha/bhukti/antara period with its 0-100 score (0 = ruled out).
function scoreDashaPeriods(eventDef, fitness, dasha) {
  const periods = [];
  dasha.mahadashas.forEach(m => m.antardashas.forEach(a => a.pratyantardashas.forEach(p => {
    const lords = { mahadasha: m.lord, antardasha: a.lord, pratyantardasha: p.lord };
    const roles = Object.keys(TIMING_WEIGHTS);
    const parts = roles.map(r => fitness[lords[r]]);
    const able = parts.every(f => f && f.giving.length);
    const covered = eventDef.requiredHouses.filter(h => able && parts.some(f => f.giving.some(x => x.house === h)));
    const base = able ? roles.reduce((s, r, i) => s + TIMING_WEIGHTS[r] * parts[i].fitness, 0) : 0;
    periods.push({
      start: p.start, end: p.end, lords, covered,
      periodScore: 100 * base * covered.length / eventDef.requiredHouses.length
    });
  })));
  return periods;
}

// Best two-week stretch of transits inside [start, end).
function bestTransitStretch(start, end, lords, fitness) {
  const movers = [
    ['Jupiter', TRANSIT_WEIGHTS.jupiter], ['Sun', TRANSIT_WEIGHTS.sun],
    [lords.antardasha, TRANSIT_WEIGHTS.antardasha], [lords.pratyantardasha, TRANSIT_WEIGHTS.pratyantardasha]
  ];
  const days = [];
  for (let t = start.getTime(); t < end.getTime(); t += DAY_MS) {
    const date = new Date(t);
    const stars = {};
    const score = movers.reduce((sum, [name, weight]) => {
      // The Moon crosses a star a day; it says nothing about a two-week stretch.
      if (name === 'Moon') return sum;
      stars[name] = stars[name] || nakshatraFromLongitude(computeSingleLongitude(name, date)).starLord;
      return sum + weight * (fitness[stars[name]] ? fitness[stars[name]].fitness : 0);
    }, 0) / movers.reduce((s, [name, weight]) => s + (name === 'Moon' ? 0 : weight), 0);
    days.push({ date, score, stars });
  }
  if (!days.length) return null;
  const span = Math.min(TIMING_STRETCH_DAYS, days.length);
  let sum = days.slice(0, span).reduce((s, d) => s + d.score, 0);
  let best = { index: 0, sum };
  for (let i = 1; i + span <= days.length; i++) {
    sum += days[i + span - 1].score - days[i - 1].score;
    if (sum > best.sum + 1e-9) best = { index: i, sum };
  }
  const middle = days[best.index + Math.floor(span / 2)];
  return {
    start: days[best.index].date,
    end: new Date(Math.min(end.getTime(), days[best.index].date.getTime() + span * DAY_MS)),
    score: 100 * best.sum / span,
    stars: middle.stars
  };
}

function timingBand(score) {
  return TIMING_BANDS.find(b => score >= b.min) || null;
}

// chart: { planets, cusps, significators }. Returns { verdict, allowed,
// windows (best first), searchStart, searchEnd }.
function findEventWindows(eventKey, chart, dasha, birthUtc, fromDate, toDate) {
  const verdict = judgeEvent(eventKey, chart.planets, chart.cusps, chart.significators);
  if (!verdict) return null;
  const earliest = addYearsUtc(birthUtc, VERDICT_EVENTS[eventKey].earliestAge);
  const searchStart = new Date(Math.max(fromDate.getTime(), earliest.getTime()));
  const allowed = verdict.statusKey === 'promised' || verdict.statusKey === 'obstructed';
  const result = { verdict, allowed, windows: [], searchStart, searchEnd: toDate };
  if (!allowed) return result;

  const fitness = eventFitnessByPlanet(verdict.eventDef, chart.planets, chart.significators);
  const minPeriodScore = (TIMING_BANDS[TIMING_BANDS.length - 1].min - 2.5 - (1 - TIMING_PERIOD_SHARE) * 100) / TIMING_PERIOD_SHARE;
  result.windows = scoreDashaPeriods(verdict.eventDef, fitness, dasha)
    .filter(p => p.periodScore > 0 && p.periodScore >= minPeriodScore && p.end > searchStart && p.start < toDate)
    .map(p => {
      const start = new Date(Math.max(p.start.getTime(), searchStart.getTime()));
      const end = new Date(Math.min(p.end.getTime(), toDate.getTime()));
      const stretch = bestTransitStretch(start, end, p.lords, fitness);
      const exact = TIMING_PERIOD_SHARE * p.periodScore + (1 - TIMING_PERIOD_SHARE) * (stretch ? stretch.score : 0);
      const score = Math.round(exact / 5) * 5;
      return { ...p, start, end, stretch, exact, score, band: timingBand(score), lordDetails: Object.values(p.lords).map(l => fitness[l]) };
    })
    .filter(w => w.band)
    .sort((a, b) => b.exact - a.exact || a.start - b.start);
  return result;
}

// Where a known event date falls among all periods between two ages: the share
// of days whose period scored LOWER (ties count half). Chance alone gives 50.
function rankKnownDate(eventKey, chart, dasha, birthUtc, knownDate, toAge) {
  const eventDef = verdictRule(eventKey);
  const fitness = eventFitnessByPlanet(eventDef, chart.planets, chart.significators);
  const periods = scoreDashaPeriods(eventDef, fitness, dasha);
  const hit = periods.find(p => knownDate >= p.start && knownDate < p.end);
  if (!hit) return null;
  const lo = addYearsUtc(birthUtc, VERDICT_EVENTS[eventKey].earliestAge).getTime();
  const hi = addYearsUtc(birthUtc, toAge).getTime();
  let below = 0, total = 0;
  periods.forEach(p => {
    const days = Math.min(p.end.getTime(), hi) - Math.max(p.start.getTime(), lo);
    if (days <= 0) return;
    total += days;
    if (p.periodScore < hit.periodScore - 1e-9) below += days;
    else if (Math.abs(p.periodScore - hit.periodScore) <= 1e-9) below += days / 2;
  });
  return { ...hit, percentile: 100 * below / total, lordDetails: Object.values(hit.lords).map(l => fitness[l]) };
}

// How many days every dasha date moves per minute of birth-time error.
function dashaDaysPerBirthMinute(birthUtc) {
  const before = computeSingleLongitude('Moon', new Date(birthUtc.getTime() - 30 * 60000));
  const after = computeSingleLongitude('Moon', new Date(birthUtc.getTime() + 30 * 60000));
  const degPerMinute = normalizeDegrees(after - before) / 60;
  const star = nakshatraFromLongitude(computeSingleLongitude('Moon', birthUtc)).starLord;
  return degPerMinute / (360 / 27) * VIMSHOTTARI_YEARS[star] * 365.25;
}

if (typeof module !== 'undefined') {
  module.exports = {
    VERDICT_TIMING_LOGIC_TEXT, eventFitnessByPlanet, scoreDashaPeriods, bestTransitStretch,
    findEventWindows, rankKnownDate, dashaDaysPerBirthMinute
  };
}
