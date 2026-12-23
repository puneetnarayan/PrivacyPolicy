// Client Reading: turns an Event Verdict into plain sentences for the client,
// in two versions. Every item carries BOTH wordings side by side, so what was
// softened can always be shown to the practitioner. No calculation here: it
// reads verdictEngine.js, verdictTiming.js and birthTimeSensitivity.js results.

const CLIENT_READING_LOGIC_TEXT = [
  ['Client Reading — Rules'],
  [''],
  ['1. FULL TRUTH states the verdict, grade, score, obstacles and test results bluntly.'],
  ['2. MELLOWED says the same thing gently. It may change the words, or leave out the grade, score and test figures. It never changes a no into a yes, hides an obstacle, or adds a hope that the chart does not show.'],
  ['3. Everything softened or left out is listed under "For you only". That part is never copied or printed.'],
  ['4. If the birth time check is Unsafe, neither version gives a yes or no.'],
  ['5. Dates are left out unless you switch them on, and then both versions say that the date method is unproven.'],
  ['6. The reading never predicts death, and never tells anyone to delay medical treatment or legal advice.']
];

// Plain-language meaning of each house for the client. Denying houses have a
// blunt and a gentle wording with the same meaning.
const CLIENT_READING_TEXT = {
  marriage: {
    heading: 'Marriage',
    giving: {
      2: 'becoming part of a family',
      7: 'a partner and a committed relationship',
      11: 'getting what you wish for'
    },
    denying: {
      1: { full: 'staying single, or putting yourself before a partner', mellow: 'a strong pull towards your independence, which can keep you single' },
      6: { full: 'quarrels, legal disputes or separation', mellow: 'serious disagreements that could pull a couple apart' },
      10: { full: 'work and status coming before the relationship', mellow: 'work and responsibilities that leave too little room for a partner' }
    },
    answers: {
      promised: {
        Excellent: { full: 'Your chart promises marriage, and the support for it is very strong.', mellow: 'Your chart promises marriage, and the support for it is very strong.' },
        Good: { full: 'Your chart promises marriage, and the support for it is good.', mellow: 'Your chart promises marriage, and the support for it is good.' }
      },
      obstructed: {
        Good: { full: 'Your chart promises marriage, but with obstacles. The signs for it are stronger than the signs against it.', mellow: 'Your chart supports marriage. The path may not be smooth, but the signs for it are stronger than the signs against it.' },
        Average: { full: 'Your chart promises marriage, but the signs for and against it are almost equal. Expect delay and difficulty.', mellow: 'Your chart supports marriage, but not easily. The signs for and against it are close to equal, so it is likely to take time and effort.' },
        Bad: { full: 'Marriage is possible, but your chart is mostly against it. Expect a long delay. It may not happen, or it may not last.', mellow: 'Marriage is possible, but your chart shows more signs against it than for it. It may take a long time, it is not assured, and it would need real care to last.' }
      },
      denied: {
        Bad: { full: 'Your chart does not promise marriage. The rule that decides this says no.', mellow: 'Your chart does not show support for marriage, and I do not want to give you false hope about it.' },
        Worse: { full: 'Your chart does not promise marriage. The rule that decides this says no, and the rest of the chart leans against it too.', mellow: 'Your chart does not show support for marriage, and the other signs do not help either. I do not want to give you false hope about it.' }
      },
      none: {
        Average: { full: 'Your chart does not promise marriage. The planet that decides this points neither to it nor against it, so I cannot say yes.', mellow: 'Your chart does not give a clear sign of marriage. It is not a firm no, but I cannot say yes.' },
        Bad: { full: 'Your chart does not promise marriage. The planet that decides this gives no sign of it, and the rest of the chart leans against it.', mellow: 'Your chart does not give a clear sign of marriage, and the other signs lean away from it. I cannot say yes.' }
      }
    },
    test: 'In a small first test on 19 people who had all married, this method said marriage was not promised for 4 of them.'
  }
};

function minutesText(n) { return n === 1 ? '1 minute' : `${n} minutes`; }

function monthText(date) {
  return date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function joinPhrases(list) {
  return list.length > 1 ? `${list.slice(0, -1).join('; ')}; and ${list[list.length - 1]}` : list[0];
}

// input: { verdict, ratingKey (null = could not be checked), minutes,
//          includeDates, timing (findEventWindows result or null), marriedBefore }
// Returns { heading, withheld, items: [{ title, full, mellow, softened }] }.
// softened says what the gentle version changed; null when both are the same.
function buildClientReading(eventKey, input) {
  const text = CLIENT_READING_TEXT[eventKey];
  const { verdict, ratingKey, minutes } = input;
  const items = [];
  const add = (title, full, mellow, softened) => items.push({ title, full, mellow, softened: full === mellow ? null : softened });
  const reading = { heading: text.heading, withheld: null, items };

  if (input.marriedBefore) {
    reading.withheld = 'married';
    const s = 'You are or have been married, so your chart is not being asked whether you will marry. This reading does not judge how a marriage goes, or a second marriage.';
    add('The answer', s, s);
    return reading;
  }

  if (ratingKey === 'unsafe') {
    reading.withheld = 'unsafe';
    add('The answer',
      `I cannot give you a yes or no on ${verdict.text.subject}. If your birth time is wrong by even ${minutesText(minutes)}, the answer can change from yes to no, or from no to yes.`,
      `I cannot give you a reliable answer on ${verdict.text.subject} yet, because it depends on your exact birth time.`,
      'Does not say that a small error can reverse the answer.');
    const s = 'Please look for a written record of your birth time, such as a hospital record or birth certificate.';
    add('What would help', s, s);
    return reading;
  }

  const promised = verdict.statusKey === 'promised' || verdict.statusKey === 'obstructed';
  const answer = text.answers[verdict.statusKey][verdict.grade.label];
  add('The answer', `${answer.full} Grade: ${verdict.grade.label} (${verdict.score} out of 100).`, answer.mellow,
    answer.full === answer.mellow ? 'Leaves out the grade and score.' : 'Gentler words. Leaves out the grade and score.');

  if (verdict.decider.giving.length) {
    const s = `Your chart links the deciding planet to: ${joinPhrases(verdict.decider.giving.map(h => text.giving[h.house]))}.`;
    add('What supports it', s, s);
  }
  if (verdict.decider.denying.length) {
    const phrases = tone => joinPhrases(verdict.decider.denying.map(h => text.denying[h.house][tone]));
    add('What works against it', `The deciding planet ${promised ? 'also points' : 'points'} to: ${phrases('full')}.`,
      `Please be aware of: ${phrases('mellow')}.`, 'Gentler words for the same obstacles.');
  }

  if (!promised) {
    const s = 'I am not giving any dates, because the chart does not promise the event.';
    add('When', s, s);
  } else if (!input.includeDates || !input.timing) {
    add('When', 'I am not giving any dates. When this method for dates was tested, it did no better than chance.',
      'I am not giving any dates, because the method for dates is not reliable enough yet.', 'Leaves out the test result for dates.');
  } else {
    const { windows, searchStart, searchEnd } = input.timing;
    const range = `${monthText(searchStart)} to ${monthText(searchEnd)}`;
    const list = windows.slice(0, 3).map(w => `${monthText(w.start)} to ${monthText(w.end)} (${w.band.label.toLowerCase()})`);
    const found = list.length
      ? `Looking at ${range}, the ${list.length > 1 ? 'most supportive periods are' : 'only supportive period is'}: ${list.join('; ')}.`
      : `Looking at ${range}, I found no supportive period.`;
    add('When', `${found} Do not rely on ${list.length ? 'these dates' : 'this'}: when this method for dates was tested, it did no better than chance.`,
      `${found} Please treat this as a rough possibility only, because the method for dates is not reliable enough yet.`, 'Leaves out the test result for dates.');
  }

  const birthTime = {
    firm: ['The answer stays the same if your birth time is wrong by up to ' + minutesText(minutes) + '.'],
    strength: [
      `If your birth time is wrong by up to ${minutesText(minutes)}, the basic answer stays the same, but the grade and the obstacles can change.`,
      `If your birth time is wrong by up to ${minutesText(minutes)}, the basic answer stays the same, but its strength and the obstacles can change.`]
  }[ratingKey] || ['I could not check how much this answer depends on your exact birth time.'];
  const care = 'This is an astrological opinion, not a proven prediction. Please do not make an important decision on it alone.';
  add('How sure is this', `${birthTime[0]} ${text.test} ${care}`, `${birthTime[birthTime.length - 1]} ${care}`, 'Leaves out the test figures.');
  return reading;
}

if (typeof module !== 'undefined') {
  module.exports = { CLIENT_READING_LOGIC_TEXT, CLIENT_READING_TEXT, buildClientReading };
}
