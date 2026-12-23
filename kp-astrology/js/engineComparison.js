// "Old vs New Rules" comparison: recalculates a birth under the app's earlier
// rules (reversed star-lord step, no node agency, Lahiri ayanamsa) and under
// the corrected ones, so changed readings can be seen native by native.
// The old rule is kept ONLY here, for comparison. Nothing else uses it.

function buildSignificatorsOldRule(planets, cusps) {
  const byHouse = {};
  const starLordsOf = names => dedupe(names
    .map(n => planets.find(p => p.name === n)).filter(Boolean).map(p => p.starLord).filter(Boolean));
  for (let h = 1; h <= 12; h++) {
    const cusp = cusps.find(c => Number(c.house) === h);
    const occupants = planets.filter(p => Number(p.house) === h).map(p => p.name);
    const owners = cusp && SIGN_LORD[cusp.sign] ? [SIGN_LORD[cusp.sign]] : [];
    byHouse[h] = {
      house: h, cuspSign: cusp ? cusp.sign : null, occupants, owners,
      allSignificators: dedupe([...occupants, ...owners, ...starLordsOf(occupants), ...starLordsOf(owners)])
    };
  }
  return byHouse;
}

// Runs fn with a given ayanamsa active, then always restores the user's own.
function withAyanamsa(id, fn) {
  const previous = getActiveAyanamsa();
  setActiveAyanamsa(id);
  try { return fn(); } finally { setActiveAyanamsa(previous); }
}

function compareOldAndNewRules(birthUtc, latitude, longitude, onDate) {
  const snapshot = (ayanamsaId, buildSig) => withAyanamsa(ayanamsaId, () => {
    const chart = generateChart(birthUtc, latitude, longitude);
    const significators = buildSig(chart.planets, chart.cusps);
    const dasha = computeVimshottariDasha(chart.moonLongitude, birthUtc, { levels: 3 });
    return { ...chart, significators, dasha, running: findActivePeriod(dasha, onDate) };
  });
  const before = snapshot('lahiri', buildSignificatorsOldRule);
  const after = snapshot('krishnamurti', buildSignificators);

  const changedCusps = after.cusps
    .map((c, i) => ({ house: c.house, before: before.cusps[i].subLord, after: c.subLord }))
    .filter(c => c.before !== c.after);

  const topicsBefore = analyzeAllLifeTopics(before.significators, null);
  const topicsAfter = analyzeAllLifeTopics(after.significators, null);
  const otherTopics = Object.keys(LIFE_TOPICS)
    .filter(key => key !== 'marriage') // marriage has its own column
    .map(key => ({ label: LIFE_TOPICS[key].label, before: topicsBefore[key].verdict, after: topicsAfter[key].verdict }))
    .filter(t => t.before !== t.after);

  // Every dasha date moves by the same amount, so one is enough to measure it.
  // Compare the SAME lord's period on both sides: when the Moon is at the edge
  // of a star, the first lord itself changes and first-to-first would mislead.
  const sharedLord = before.dasha.mahadashas[1].lord;
  const endOf = d => d.mahadashas.find(m => m.lord === sharedLord).end;
  const shiftDays = Math.round((endOf(after.dasha) - endOf(before.dasha)) / 86400000);

  return {
    changedCusps, otherTopics, shiftDays,
    runningBefore: before.running, runningAfter: after.running,
    seventhSubLord: { before: before.cusps[6].subLord, after: after.cusps[6].subLord },
    marriageBefore: topicsBefore.marriage.verdict,
    marriageAfter: judgeEvent('marriage', after.planets, after.cusps, after.significators)
  };
}

if (typeof module !== 'undefined') {
  module.exports = { buildSignificatorsOldRule, compareOldAndNewRules, withAyanamsa };
}
