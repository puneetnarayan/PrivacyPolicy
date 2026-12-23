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
  ['   For a bad event (loss, illness, operation) the score is turned round: 100 means well protected and 0 means high risk. So Excellent is always good news and Worse is always bad news.'],
  ['5. The decider limits the grade. A denied event can never score above Bad, a clean promise never below Good, and a promise with obstacles is never Excellent or Worse. For bad events these limits are mirrored.'],
  ['6. Extra conditions: serious illness needs at least two of houses 6, 8 and 12. Job loss needs at least two of 1, 5, 9 and 12. Settling abroad needs at least two of 3, 9 and 12. An operation needs the same, plus a link between the decider and Mars (it is Mars, is in the star or sub of Mars, or is a node acting for Mars).'],
  [''],
  ['What is KP and what is this app: steps 1 and 2 are the standard KP cuspal sub lord rule. How well published KP sources support each list of houses is shown under "Rules for all events". The percentages, level weights and grade limits in steps 3 to 6 are this app\'s own choices and are not proven on real cases.'],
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

// The same four answers for an event nobody wants. The score still runs from
// 0 (bad for the native) to 100 (good for the native).
const RISK_STATUS = {
  promised: { label: 'Risk shown', minScore: 0, maxScore: 35 },
  obstructed: { label: 'Risk, with protection', minScore: 20, maxScore: 75 },
  denied: { label: 'Risk not shown', minScore: 60, maxScore: 100 },
  none: { label: 'No clear sign', minScore: 40, maxScore: 75 }
};

// House lists for events that eventRules.js does not have, kept here so they
// do not appear in the older tabs. For a risk, requiredHouses BRING the event
// and opposingHouses PROTECT from it. minRequired / mustLink: see logic step 6.
const VERDICT_ONLY_RULES = {
  money: { label: 'Money (comfort or poverty)', category: 'Finance', requiredHouses: [2, 6, 10, 11], supportingHouses: [], opposingHouses: [5, 8, 12], topicCuspHouse: 2 },
  monetary_loss: { label: 'Heavy Money Loss', category: 'Finance', requiredHouses: [5, 8, 12], supportingHouses: [], opposingHouses: [2, 6, 10, 11], topicCuspHouse: 12 },
  health_issue: { label: 'Serious Illness', category: 'Health', requiredHouses: [6, 8, 12], supportingHouses: [], opposingHouses: [1, 5, 11], topicCuspHouse: 6, minRequired: 2 },
  operation: { label: 'Operation', category: 'Health', requiredHouses: [6, 8, 12], supportingHouses: [], opposingHouses: [1, 5, 11], topicCuspHouse: 8, minRequired: 2, mustLink: 'Mars' },
  job_loss: { label: 'Job Loss', category: 'Career', requiredHouses: [1, 5, 9, 12], supportingHouses: [], opposingHouses: [2, 6, 10, 11], topicCuspHouse: 10, minRequired: 2 }
};

// Events the engine judges. Houses and main cusp come from eventRules.js or
// VERDICT_ONLY_RULES, so they are never defined twice; the wording lives here.
// earliestAge: no dates are given before it. basis: how far sources back it.
const VERDICT_EVENTS = {
  marriage: {
    subject: 'marriage',
    earliestAge: 18,
    givingText: 'family (2nd), partnership (7th) and fulfilment (11th)',
    denyingText: 'staying single (1st), separation (6th) and distance from partnership (10th)',
    basis: 'Sources agree on the giving houses and the 7th cusp. Most give 1, 6, 10 as denial.'
  },
  childbirth: {
    subject: 'a child',
    earliestAge: 18,
    givingText: 'growth of the family (2nd), children (5th) and fulfilment (11th)',
    denyingText: 'the 12th house from each of those: 1st, 4th and 10th',
    basis: 'Sources agree on 2, 5, 11 and the 5th cusp. For denial, a source was found for 4 and 10 but not for 1.'
  },
  property_purchase: {
    subject: 'a home of one\'s own',
    earliestAge: 18,
    givingText: 'land and home (4th), fulfilment (11th) and money spent on buying (12th)',
    denyingText: 'giving up a home (3rd) and selling or a failed deal (10th)',
    basis: 'Sources agree on 4, 11, 12 and the 4th cusp. Only one source was found for 3 and 10 as denial.'
  },
  court_result: {
    subject: 'a win in court',
    earliestAge: 18,
    givingText: 'own strength (1st), beating an opponent (6th) and success (11th)',
    denyingText: 'the opponent (7th), setbacks (8th) and loss (12th)',
    basis: 'Sources agree on 6 and 11 for winning. Only one source each was found for 1, and for 7, 8, 12 as losing.',
    condition: 'This applies only if there is a court case. It does not say whether one will happen.'
  },
  money: {
    subject: 'financial comfort',
    earliestAge: 18,
    givingText: 'savings (2nd), regular earnings (6th), work income (10th) and gains (11th)',
    denyingText: 'speculation (5th), debt and sudden loss (8th) and money draining away (12th)',
    basis: 'Sources agree on the houses and the 2nd cusp. "Denied" is read here as a lasting shortage of money.'
  },
  monetary_loss: {
    subject: 'heavy money loss',
    risk: true,
    earliestAge: 18,
    givingText: 'speculation (5th), debt and sudden loss (8th) and money draining away (12th)',
    denyingText: 'savings (2nd), regular earnings (6th), work income (10th) and gains (11th)',
    basis: 'Sources agree on the houses. Using the 12th cusp as the decider is this app\'s own choice.'
  },
  health_issue: {
    subject: 'serious illness',
    risk: true, health: true,
    earliestAge: 0,
    givingText: 'illness (6th), a health crisis (8th) and hospital (12th)',
    denyingText: 'a strong body (1st), recovery (5th) and getting well (11th)',
    basis: 'Sources agree on 6, 8, 12 and the 6th cusp, and mostly on 1, 5, 11 for recovery. Needing two of the three houses is this app\'s own choice.'
  },
  operation: {
    subject: 'an operation',
    risk: true, health: true,
    earliestAge: 0,
    givingText: 'illness or injury (6th), surgery or a crisis (8th) and hospital (12th)',
    denyingText: 'a strong body (1st), recovery (5th) and getting well (11th)',
    basis: 'Weak. Sources agree that 6, 8, 12 act together, but differ on whether Mars must be involved. One source uses the 8th cusp, for accidents and injuries.'
  },
  job: {
    subject: 'a job',
    earliestAge: 18,
    givingText: 'income (2nd), service (6th), profession (10th) and gains (11th)',
    denyingText: 'the break from service (5th), setbacks (8th) and loss (12th)',
    basis: 'Sources agree on 2, 6, 10, 11. Most read the 10th cusp first, and some the 6th. Only one source was found for 5, 8, 12 as denial.'
  },
  promotion: {
    subject: 'a promotion',
    earliestAge: 18,
    givingText: 'income (2nd), service (6th), status (10th) and gains (11th)',
    denyingText: 'the break from service (5th), setbacks (8th) and loss (12th)',
    basis: 'Sources agree on 2, 6, 10, 11. Only one source was found for the 11th cusp as the decider. The denying houses are taken from the job rule.',
    condition: 'This applies only to someone who has a job.'
  },
  job_change: {
    subject: 'a change of job',
    earliestAge: 18,
    givingText: 'a move (3rd), leaving service (5th) and leaving the present post (9th)',
    denyingText: 'the 12th house from each of those: 2nd, 4th and 8th',
    basis: 'Weakest of all. Sources contradict each other: 3, 5, 9 in one, 3, 10, 12 in another. The denying houses and the 6th cusp are this app\'s own choice.',
    condition: 'This judges only whether a change happens. It does not say whether the new job is better.'
  },
  job_loss: {
    subject: 'job loss',
    risk: true,
    earliestAge: 18,
    givingText: 'leaving status (1st), leaving service (5th), leaving the post (9th) and loss (12th)',
    denyingText: 'income (2nd), service (6th), profession (10th) and gains (11th)',
    basis: 'One source gives 1, 5, 9, 12, also for retirement, suspension and long leave. The 10th cusp and needing two of the four houses are this app\'s own choice.',
    condition: 'This applies only to someone who has a job. The same houses also show retirement or long leave.'
  },
  business: {
    subject: 'success in business',
    earliestAge: 18,
    givingText: 'income (2nd), trade and partners (7th), profession (10th) and gains (11th)',
    denyingText: 'service instead of business (6th), setbacks (8th) and loss (12th)',
    basis: 'Sources agree on 2, 7, 10, 11. One uses the 7th cusp for gain in business. 6 as unfavourable is found; 8 and 12 were not found for business, and one source gives 1, 5, 9 instead.',
    condition: 'This applies only to someone who runs or starts a business.'
  },
  education: {
    subject: 'success in education',
    earliestAge: 15,
    givingText: 'schooling (4th), higher learning (9th) and success (11th)',
    denyingText: 'low marks or leaving school (3rd), setbacks (8th) and breaks (12th)',
    basis: 'Sources agree on 4, 9, 11 and the 4th cusp, and on 8 and 12 for breaks. 3 is found only for low marks.'
  },
  higher_education: {
    subject: 'higher education',
    earliestAge: 17,
    givingText: 'schooling (4th), higher learning (9th) and success (11th)',
    denyingText: 'low marks or leaving school (3rd), setbacks (8th) and breaks (12th)',
    basis: 'Sources agree on 4, 9, 11 and the 9th cusp. One gives 6, 9, 11. The denying houses are taken from the education rule.'
  },
  competitive_examination: {
    subject: 'success in competitive exams',
    earliestAge: 15,
    givingText: 'intellect (5th), beating competitors (6th), higher learning (9th) and success (11th)',
    denyingText: 'low marks (3rd), setbacks (8th) and loss (12th)',
    basis: 'Weak. Only one general astrology article, not a KP one, gives 5, 6, 9, 11 for these exams. The 9th cusp and the denying houses are this app\'s own choice.',
    condition: 'This applies only to someone who sits such an exam.'
  },
  foreign_travel: {
    subject: 'travel abroad',
    earliestAge: 0,
    givingText: 'journeys (3rd), long journeys (9th) and foreign places (12th)',
    denyingText: 'family roots (2nd) and home (4th)',
    basis: 'Sources agree on 3, 9, 12, the 12th cusp, and 4 as the main obstacle. Only one source was found for 2.',
    condition: 'The grade shows how strongly the chart points to it, not whether it is good for the native.'
  },
  foreign_settlement: {
    subject: 'a life settled abroad',
    earliestAge: 18,
    givingText: 'leaving home (3rd), long journeys (9th) and foreign places (12th)',
    denyingText: 'staying near one\'s own place (1st), home (4th) and service at home (6th)',
    basis: 'Sources agree on 3, 9, 12, the 12th cusp, and 4 as denial. Only one source was found for 1 and 6. Needing two of the three houses is this app\'s own choice.',
    condition: 'The grade shows how strongly the chart points to it, not whether it is good for the native.'
  }
};

const VERDICT_CATEGORIES = [...new Set(Object.keys(VERDICT_EVENTS).map(k => verdictRule(k).category))];

function verdictRule(eventKey) {
  return EVENT_RULES[eventKey] || VERDICT_ONLY_RULES[eventKey];
}

// "promises marriage" / "shows a risk of serious illness", and the negatives.
function verdictPhrases(text) {
  return text.risk
    ? { yes: `shows a risk of ${text.subject}`, no: `does not show a risk of ${text.subject}`, flips: `between showing a risk of ${text.subject} and not showing it` }
    : { yes: `promises ${text.subject}`, no: `does not promise ${text.subject}`, flips: `between promising ${text.subject} and not promising it` };
}

// Is this planet Mars (or whichever), in its star or sub, or a node acting for it?
function isLinkedToPlanet(name, target, planets) {
  const p = planets.find(x => x.name === name);
  return name === target || p.starLord === target || p.subLord === target || (nodeAgencyMap(planets)[name] || []).includes(target);
}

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
  const eventDef = verdictRule(eventKey);
  const text = VERDICT_EVENTS[eventKey];
  const cuspSubLord = h => (cusps.find(c => Number(c.house) === h) || {}).subLord;
  const mainCusp = eventDef.topicCuspHouse;
  const deciderName = cuspSubLord(mainCusp);
  const deciderPlanet = planets.find(p => p.name === deciderName);
  if (!deciderPlanet) return null;

  // balance below is + when it favours the native, for wanted events and risks alike.
  const weigh = name => {
    const w = weighPlanetForEvent(name, eventDef, planets, significators);
    return { ...w, balance: text.risk ? 0 - w.balance : w.balance };
  };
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

  const unmet = [];
  if (decider.giving.length && decider.giving.length < (eventDef.minRequired || 1)) {
    unmet.push(`${text.subject} needs at least ${eventDef.minRequired} of houses ${eventDef.requiredHouses.join(', ')}`);
  }
  if (decider.giving.length && eventDef.mustLink && !isLinkedToPlanet(deciderName, eventDef.mustLink, planets)) {
    unmet.push(`${text.subject} needs a link with ${eventDef.mustLink}, and ${deciderName} has none`);
  }
  const statusKey = unmet.length ? 'none'
    : decider.giving.length ? (decider.denying.length ? 'obstructed' : 'promised')
      : (decider.denying.length ? 'denied' : 'none');
  const status = (text.risk ? RISK_STATUS : VERDICT_STATUS)[statusKey];

  const totalWeight = checks.reduce((s, c) => s + c.weight, 0);
  const balance = checks.reduce((s, c) => s + c.weight * c.balance, 0) / totalWeight;
  const rounded = Math.round((50 + 50 * balance) / 5) * 5;
  const score = Math.min(status.maxScore, Math.max(status.minScore, rounded));

  return {
    eventKey, eventDef, text, mainCusp, statusKey, statusLabel: status.label,
    score, unlimitedScore: rounded, grade: gradeForScore(score), decider, checks, unmet,
    summary: (text.risk ? riskSummary : verdictSummary)(statusKey, score, decider, eventDef, text, mainCusp, unmet)
  };
}

function ordinal(n) {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th';
  return n + suffix;
}

function verdictSummary(statusKey, score, decider, eventDef, text, mainCusp, unmet) {
  const list = hs => hs.map(h => h.house).join(', ');
  const who = `${decider.planet}, the sub lord of the ${ordinal(mainCusp)} cusp,`;
  if (statusKey === 'promised') {
    return `The chart promises ${text.subject}. ${who} signifies house(s) ${list(decider.giving)} and none of the denying houses (${eventDef.opposingHouses.join(', ')}).`;
  }
  if (statusKey === 'denied') {
    return `The chart denies ${text.subject}. ${who} signifies only the denying house(s) ${list(decider.denying)} and none of the giving houses (${eventDef.requiredHouses.join(', ')}). By the KP rule, no dasha period can give an event the chart does not promise.`;
  }
  if (unmet.length) {
    return `The chart does not clearly indicate ${text.subject}. ${who} signifies the giving house(s) ${list(decider.giving)}, but that is not enough: ${unmet.join(', and ')}.`;
  }
  if (statusKey === 'none') {
    return `The chart does not clearly indicate ${text.subject}. ${who} signifies neither the giving houses (${eventDef.requiredHouses.join(', ')}) nor the denying houses (${eventDef.opposingHouses.join(', ')}).`;
  }
  const lean = score >= 60 ? 'The giving side is stronger, so it should come through despite the obstacles.'
    : score >= 40 ? 'The two sides are close to equal, so expect delay and difficulty.'
      : 'The denying side is stronger, so expect long delay, and it may not happen or may not last.';
  return `The chart promises ${text.subject}, but with obstacles. ${who} signifies giving house(s) ${list(decider.giving)} and also denying house(s) ${list(decider.denying)}. ${lean}`;
}

function riskSummary(statusKey, score, decider, eventDef, text, mainCusp, unmet) {
  const list = hs => hs.map(h => h.house).join(', ');
  const who = `${decider.planet}, the sub lord of the ${ordinal(mainCusp)} cusp,`;
  const risk = eventDef.requiredHouses.join(', '), safe = eventDef.opposingHouses.join(', ');
  if (statusKey === 'promised') {
    return `The chart shows a risk of ${text.subject}. ${who} signifies the risk house(s) ${list(decider.giving)} and none of the protecting houses (${safe}).`;
  }
  if (statusKey === 'denied') {
    return `The chart does not show a risk of ${text.subject}. ${who} signifies the protecting house(s) ${list(decider.denying)} and none of the risk houses (${risk}).`;
  }
  if (statusKey === 'none') {
    return `The chart gives no clear sign of ${text.subject}. ${who} signifies ` + (unmet.length
      ? `the risk house(s) ${list(decider.giving)}, but that is not enough: ${unmet.join(', and ')}.`
      : `neither the risk houses (${risk}) nor the protecting houses (${safe}).`);
  }
  const lean = score >= 60 ? 'The protection is stronger than the risk.'
    : score >= 40 ? 'The risk and the protection are close to equal.' : 'The risk is stronger than the protection.';
  return `The chart shows a risk of ${text.subject}, with some protection. ${who} signifies the risk house(s) ${list(decider.giving)} and also the protecting house(s) ${list(decider.denying)}. ${lean}`;
}

if (typeof module !== 'undefined') {
  module.exports = {
    EVENT_VERDICT_LOGIC_TEXT, VERDICT_EVENTS, VERDICT_GRADES, VERDICT_STATUS,
    judgeEvent, hasVerdictRule, gradeForScore, weighPlanetForEvent
  };
}
