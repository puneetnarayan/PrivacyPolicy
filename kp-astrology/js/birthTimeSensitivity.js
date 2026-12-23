// Birth time check: recalculates the whole chart for birth times around the
// one entered and reports where the verdict changes. Nothing is estimated:
// every sample is a full generateChart() + judgeEvent(). It never suggests a
// corrected birth time. Uses autoChart.js, significators.js, verdictEngine.js.

const BIRTH_TIME_CHECK_LOGIC_TEXT = [
  ['Birth time check — Logic and Sequence'],
  [''],
  ['1. The full chart and verdict are recalculated every 10 seconds, from 30 minutes before to 30 minutes after the birth time entered.'],
  ['2. FIRM: the verdict and the grade are the same at every time inside the range you choose.'],
  ['3. STRENGTH UNCERTAIN: the event stays promised (or stays not promised) across the range, but the grade or the obstacles change.'],
  ['4. UNSAFE: part of the range promises the event and part does not. The birth time decides the answer, so no answer should be given.'],
  ['5. The share of each verdict treats every time in the range as equally likely, in steps of 5%.'],
  [''],
  ['Why it matters: the 7th cusp crosses a whole sub in a few minutes, and its sub lord decides the verdict.'],
  ['A firm result means only that the answer does not depend on small birth-time errors. It does not mean that the prediction is right.']
];

const BIRTH_TIME_SCAN_MINUTES = 30;
const BIRTH_TIME_STEP_SECONDS = 10;

const BIRTH_TIME_RATINGS = {
  firm: { label: 'Firm', css: 'verdict-good' },
  strength: { label: 'Strength uncertain', css: 'verdict-average' },
  unsafe: { label: 'Unsafe', css: 'verdict-worse' }
};

// Charts for every step around birthUtc: [{ offset (seconds), chart }].
function scanBirthTimes(birthUtc, latitude, longitude, minutes = BIRTH_TIME_SCAN_MINUTES, stepSeconds = BIRTH_TIME_STEP_SECONDS) {
  const samples = [];
  for (let offset = -minutes * 60; offset <= minutes * 60; offset += stepSeconds) {
    const chart = generateChart(new Date(birthUtc.getTime() + offset * 1000), latitude, longitude);
    chart.significators = buildSignificators(chart.planets, chart.cusps);
    samples.push({ offset, chart });
  }
  return samples;
}

const isPromised = verdict => verdict.statusKey === 'promised' || verdict.statusKey === 'obstructed';
const sameVerdict = (a, b) => a.statusKey === b.statusKey && a.grade.label === b.grade.label;

// The most important difference between two neighbouring samples, in words.
function describeChartChange(from, to) {
  const a = from.verdict, b = to.verdict;
  if (a.decider.planet !== b.decider.planet) {
    return `the ${ordinal(a.mainCusp)} cusp sub lord becomes ${b.decider.planet} instead of ${a.decider.planet}`;
  }
  const parts = [];
  to.chart.planets.forEach((p, i) => {
    const q = from.chart.planets[i];
    if (p.house !== q.house) parts.push(`${p.name} moves to house ${p.house} from house ${q.house}`);
    if (p.starLord !== q.starLord) parts.push(`${p.name}'s star lord becomes ${p.starLord}`);
    else if (p.subLord !== q.subLord) parts.push(`${p.name}'s sub lord becomes ${p.subLord}`);
  });
  to.chart.cusps.forEach((c, i) => {
    const d = from.chart.cusps[i];
    if (c.sign !== d.sign) parts.push(`the ${ordinal(c.house)} cusp moves into ${c.sign}`);
    if (c.subLord !== d.subLord && a.eventDef.requiredHouses.includes(c.house)) {
      parts.push(`the ${ordinal(c.house)} cusp sub lord becomes ${c.subLord} instead of ${d.subLord}`);
    }
  });
  return parts.join(', and ');
}

// Walks outward from the entered time; direction is -1 (earlier) or +1 (later).
function firstVerdictChange(judged, direction) {
  const base = judged.findIndex(s => s.offset === 0);
  for (let i = base + direction; i >= 0 && i < judged.length; i += direction) {
    if (!sameVerdict(judged[i].verdict, judged[base].verdict)) {
      return { offset: judged[i].offset, verdict: judged[i].verdict, reason: describeChartChange(judged[i - direction], judged[i]) };
    }
  }
  return null;
}

// samples: from scanBirthTimes(). minutes: how far out the birth time could be.
// Returns { rating, rows, shares, earlier, later } or null.
function checkBirthTime(eventKey, samples, minutes) {
  const judged = samples.map(s => ({ ...s, verdict: judgeEvent(eventKey, s.chart.planets, s.chart.cusps, s.chart.significators) }));
  if (judged.some(s => !s.verdict)) return null;
  const base = judged.find(s => s.offset === 0).verdict;
  const inRange = judged.filter(s => Math.abs(s.offset) <= minutes * 60);

  const rows = [];
  inRange.forEach(s => {
    const last = rows[rows.length - 1];
    if (last && sameVerdict(last.verdict, s.verdict) && last.verdict.decider.planet === s.verdict.decider.planet) {
      last.end = s.offset;
      last.scores.push(s.verdict.score);
      if (s.offset <= 0) last.sample = s; // the sample nearest the entered time
    } else {
      rows.push({ start: s.offset, end: s.offset, verdict: s.verdict, scores: [s.verdict.score], sample: s });
    }
  });
  rows.forEach(r => { r.isEntered = r.start <= 0 && r.end >= 0; });

  const counts = {};
  inRange.forEach(s => { counts[s.verdict.statusLabel] = (counts[s.verdict.statusLabel] || 0) + 1; });
  const shares = Object.entries(counts)
    .map(([label, n]) => ({ label, percent: 100 * n / inRange.length }))
    .sort((a, b) => b.percent - a.percent);

  const ratingKey = inRange.some(s => isPromised(s.verdict) !== isPromised(base)) ? 'unsafe'
    : inRange.some(s => !sameVerdict(s.verdict, base)) ? 'strength' : 'firm';
  return {
    ratingKey, rating: BIRTH_TIME_RATINGS[ratingKey], base, rows, shares,
    earlier: firstVerdictChange(judged, -1), later: firstVerdictChange(judged, 1)
  };
}

// For all 12 cusps: the sub lord now and the nearest change on each side.
function cuspSubLordChanges(samples) {
  const base = samples.findIndex(s => s.offset === 0);
  const nearest = (h, direction) => {
    for (let i = base + direction; i >= 0 && i < samples.length; i += direction) {
      const subLord = samples[i].chart.cusps[h].subLord;
      if (subLord !== samples[base].chart.cusps[h].subLord) return { offset: samples[i].offset, subLord };
    }
    return null;
  };
  return samples[base].chart.cusps.map((c, h) => ({
    house: c.house, subLord: c.subLord, earlier: nearest(h, -1), later: nearest(h, 1)
  }));
}

if (typeof module !== 'undefined') {
  module.exports = { BIRTH_TIME_CHECK_LOGIC_TEXT, scanBirthTimes, checkBirthTime, cuspSubLordChanges };
}
