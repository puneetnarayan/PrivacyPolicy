// Event Verdict engine: decides WHETHER an event is promised in the birth
// chart, by the KP rule that the SUB LORD of the event's main cusp has the
// final say, and grades the result on five levels. Opposing houses lower the
// result, and "denied" is a possible answer.
//
// WHEN is judged separately, in verdictTiming.js. This file reads significators.js output and the house
// groups in eventRules.js; no astronomical calculation happens here.

const EVENT_VERDICT_LOGIC_TEXT = [
  ['Event Verdict — Logic and Sequence'],
  [''],
  ['1. Every event has a main cusp (the 7th for marriage), houses that give it (2, 7, 11) and houses that deny it (1, 6, 10).'],
  ['2. THE DECIDER: the sub lord of the main cusp. List every house it signifies (its star lord\'s houses first, then its own).'],
  ['   - Signifies giving houses only: PROMISED.'],
  ['   - Signifies both: PROMISED, WITH OBSTACLES.'],
  ['   - Signifies denying houses only: DENIED.'],
  ['   - Signifies neither: NOT INDICATED.'],
  ['3. THE GRADE measures how strongly the chart favours the event. Each house counts by level: A = 4, B = 3, C = 2, D = 1. Giving houses add, denying houses subtract. Four checks are combined: the main cusp sub lord (60%), that planet\'s own sub lord (20%), and the sub lords of the two other giving cusps (10% each).'],
  ['4. Score out of 100, in steps of 5: 80+ Excellent, 60-75 Good, 40-55 Average, 20-35 Bad, below 20 Worse.'],
  ['5. The decider limits the grade. A denied event can never score above Bad, a clean promise never below Good, and a promise with obstacles is never Excellent or Worse.'],
  [''],
  ['What is KP and what is this app: steps 1 and 2 are the standard KP cuspal sub lord rule. The percentages, level weights and grade limits in steps 3 to 5 are this app\'s own choices and are not proven on real cases.'],
  ['The verdict depends on an accurate birth time. A few minutes can change the sub lord of a cusp, and with it the verdict.']
];

const VERDICT_LEVEL_WEIGHT = { A: 4, B: 3, C: 2, D: 1 };
const VERDICT_WEIGHTS = { decider: 0.6, deciderSub: 0.2, otherCusp: 0.1 };

const VERDICT_GRADES = [
  { min: 80, label: 'Excellent', css: 'verdict-excellent' },
  { min: 60, label: 'Good', css: 'verdict-good' },
  { min: 40, label: 'Average', css: 'verdict-average' },
  { min: 20, label: 'Bad', css: 'verdict-bad' },
  { min: 0, label: 'Worse', css: 'verdict-worse' }
];

const VERDICT_STATUS = {
  promised: { label: 'Promised', minScore: 60, maxScore: 100 },
  obstructed: { label: 'Promised, with obstacles', minScore: 20, maxScore: 75 },
  denied: { label: 'Denied', minScore: 0, maxScore: 35 },
  none: { label: 'Not indicated', minScore: 20, maxScore: 55 }
};

// Events the engine judges. Houses and main cusp come from eventRules.js, so
// they are never defined twice; only the wording lives here.
const VERDICT_EVENTS = {
  marriage: {
    subject: 'marriage',
    earliestAge: 18, // no dates are given before this age
    givingText: 'family (2nd), partnership (7th) and fulfilment (11th)',
    denyingText: 'staying single (1st), separation (6th) and distance from partnership (10th)'
  }
};

function gradeForScore(score) {
  return VERDICT_GRADES.find(g => score >= g.min);
}

// Weighs one planet's houses for and against the event.
// balance runs from -1 (only denying) to +1 (only giving); 0 if neither.
function weighPlanetForEvent(planetName, eventDef, planets, significators) {
  const houses = explainPlanetHouses(planets, significators, planetName);
  const pick = list => houses.filter(h => list.includes(h.house));
  const total = list => list.reduce((sum, h) => sum + VERDICT_LEVEL_WEIGHT[h.level], 0);
  const giving = pick(eventDef.requiredHouses);
  const denying = pick(eventDef.opposingHouses);
  const g = total(giving), d = total(denying);
  return { planet: planetName, houses, giving, denying, balance: g + d ? (g - d) / (g + d) : 0 };
}

function hasVerdictRule(eventKey) {
  return Object.prototype.hasOwnProperty.call(VERDICT_EVENTS, eventKey);
}

// Returns null when the chart lacks the main cusp's sub lord.
function judgeEvent(eventKey, planets, cusps, significators) {
  const eventDef = EVENT_RULES[eventKey];
  const text = VERDICT_EVENTS[eventKey];
  const cuspSubLord = h => (cusps.find(c => Number(c.house) === h) || {}).subLord;
  const mainCusp = eventDef.topicCuspHouse;
  const deciderName = cuspSubLord(mainCusp);
  const deciderPlanet = planets.find(p => p.name === deciderName);
  if (!deciderPlanet) return null;

  const weigh = name => weighPlanetForEvent(name, eventDef, planets, significators);
  const decider = weigh(deciderName);
  const checks = [{ role: `Sub lord of the ${ordinal(mainCusp)} cusp (the decider)`, weight: VERDICT_WEIGHTS.decider, ...decider }];
  if (planets.some(p => p.name === deciderPlanet.subLord)) {
    checks.push({ role: `Sub lord of ${deciderName}`, weight: VERDICT_WEIGHTS.deciderSub, ...weigh(deciderPlanet.subLord) });
  }
  eventDef.requiredHouses.filter(h => h !== mainCusp).forEach(h => {
    const name = cuspSubLord(h);
    if (planets.some(p => p.name === name)) {
      checks.push({ role: `Sub lord of the ${ordinal(h)} cusp`, weight: VERDICT_WEIGHTS.otherCusp, ...weigh(name) });
    }
  });

  const statusKey = decider.giving.length
    ? (decider.denying.length ? 'obstructed' : 'promised')
    : (decider.denying.length ? 'denied' : 'none');
  const status = VERDICT_STATUS[statusKey];

  const totalWeight = checks.reduce((s, c) => s + c.weight, 0);
  const balance = checks.reduce((s, c) => s + c.weight * c.balance, 0) / totalWeight;
  const rounded = Math.round((50 + 50 * balance) / 5) * 5;
  const score = Math.min(status.maxScore, Math.max(status.minScore, rounded));

  return {
    eventKey, eventDef, text, mainCusp, statusKey, statusLabel: status.label,
    score, unlimitedScore: rounded, grade: gradeForScore(score), decider, checks,
    summary: verdictSummary(statusKey, score, decider, eventDef, text, mainCusp)
  };
}

function ordinal(n) {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th';
  return n + suffix;
}

function verdictSummary(statusKey, score, decider, eventDef, text, mainCusp) {
  const list = hs => hs.map(h => h.house).join(', ');
  const who = `${decider.planet}, the sub lord of the ${ordinal(mainCusp)} cusp,`;
  if (statusKey === 'promised') {
    return `The chart promises ${text.subject}. ${who} signifies house(s) ${list(decider.giving)} and none of the denying houses (${eventDef.opposingHouses.join(', ')}).`;
  }
  if (statusKey === 'denied') {
    return `The chart denies ${text.subject}. ${who} signifies only the denying house(s) ${list(decider.denying)} and none of the giving houses (${eventDef.requiredHouses.join(', ')}). By the KP rule, no dasha period can give an event the chart does not promise.`;
  }
  if (statusKey === 'none') {
    return `The chart does not clearly indicate ${text.subject}. ${who} signifies neither the giving houses (${eventDef.requiredHouses.join(', ')}) nor the denying houses (${eventDef.opposingHouses.join(', ')}).`;
  }
  const lean = score >= 60 ? 'The giving side is stronger, so it should come through despite the obstacles.'
    : score >= 40 ? 'The two sides are close to equal, so expect delay and difficulty.'
      : 'The denying side is stronger, so expect long delay, and it may not happen or may not last.';
  return `The chart promises ${text.subject}, but with obstacles. ${who} signifies giving house(s) ${list(decider.giving)} and also denying house(s) ${list(decider.denying)}. ${lean}`;
}

if (typeof module !== 'undefined') {
  module.exports = {
    EVENT_VERDICT_LOGIC_TEXT, VERDICT_EVENTS, VERDICT_GRADES, VERDICT_STATUS,
    judgeEvent, hasVerdictRule, gradeForScore, weighPlanetForEvent
  };
}
