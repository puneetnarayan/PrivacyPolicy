// Client Reading: turns Event Verdicts into plain sentences for the client, in
// two versions. Every item carries BOTH wordings side by side, so what was
// softened can always be shown to the practitioner. No calculation here: it
// reads verdictEngine.js, verdictTiming.js and birthTimeSensitivity.js results.

const CLIENT_READING_LOGIC_TEXT = [
  ['Client Reading — Rules'],
  [''],
  ['1. FULL TRUTH states the verdict, grade, score, obstacles and test results bluntly.'],
  ['2. MELLOWED says the same thing gently. It may change the words, or leave out the grade, score and test figures. It never changes a no into a yes, a risk into no risk, hides an obstacle, or adds a hope that the chart does not show.'],
  ['3. Everything softened or left out is listed under "For you only". That part is never copied or printed. Topics you did not include are listed there too, with their verdicts.'],
  ['4. If the birth time check is Unsafe for a topic, neither version gives an answer on it.'],
  ['5. Dates are left out unless you switch them on, and then both versions say that the date method is unproven. Dates are never given to a client for illness or operations.'],
  ['6. The reading never predicts death, and never tells anyone to delay medical treatment or legal advice. Health, children, court and money topics always point to a doctor, a lawyer or caution, in both versions.']
];

const both = s => ({ full: s, mellow: s });

// Wording that several events share.
const MONEY_GOOD = { 2: 'savings', 6: 'regular earnings', 10: 'income from your work', 11: 'gains and profit' };
const MONEY_BAD = {
  5: { full: 'money lost by speculation or gambling', mellow: 'losses from risky money choices' },
  8: { full: 'debt, sudden losses, or depending on others for money', mellow: 'sudden expenses, debt, or needing help from others' },
  12: { full: 'money draining away', mellow: 'spending that is hard to control' }
};
const WORK_BAD = {
  5: { full: 'a break in service', mellow: 'gaps between jobs' },
  8: { full: 'setbacks or disgrace at work', mellow: 'serious setbacks at work' },
  12: { full: 'losing work', mellow: 'a real chance of being without work' }
};
const STUDY_GOOD = { 4: 'schooling', 9: 'higher learning', 11: 'getting the result you want' };
const STUDY_BAD = {
  3: { full: 'low marks, or leaving studies early', mellow: 'marks below what you hope for, or a wish to stop early' },
  8: { full: 'failure and setbacks in studies', mellow: 'serious setbacks in studies, including failed exams' },
  12: { full: 'studies broken off', mellow: 'breaks that can end your studies' }
};
const STUDY_CARE = 'Your work and your teachers matter far more than a chart. Please do not drop a course or an exam because of this reading.';
const TRAVEL_CARE = 'Whatever the chart says, check visa rules and costs before you plan.';
const HEALTH_GOOD = { 1: 'a strong body', 5: 'recovery from illness', 11: 'getting well again' };

// good: houses in the native's favour. bad: houses against, blunt and gentle.
// tail: what "mostly against it" means for this event. care: always shown.
// have: the event has already happened, so the question no longer applies.
const CLIENT_READING_TEXT = {
  marriage: {
    heading: 'Marriage', subject: 'marriage',
    good: { 2: 'becoming part of a family', 7: 'a partner and a committed relationship', 11: 'getting what you wish for' },
    bad: {
      1: { full: 'staying single, or putting yourself before a partner', mellow: 'a strong pull towards your independence, which can keep you single' },
      6: { full: 'quarrels, legal disputes or separation', mellow: 'serious disagreements that could pull a couple apart' },
      10: { full: 'work and status coming before the relationship', mellow: 'work and responsibilities that leave too little room for a partner' }
    },
    tail: { full: 'Expect a long delay. It may not happen, or it may not last.', mellow: 'It may take a long time, it is not assured, and it would need real care to last.' },
    have: { label: 'married now or before', text: 'You are or have been married, so your chart is not being asked whether you will marry. This reading does not judge how a marriage goes, or a second marriage.' },
    test: 'In a small first test on 19 people who had all married, this method said marriage was not promised for 4 of them.'
  },
  childbirth: {
    heading: 'Children', subject: 'a child', support: 'having a child',
    good: { 2: 'growth of the family', 5: 'children', 11: 'getting what you wish for' },
    bad: {
      1: { full: 'a life without children', mellow: 'a life centred on yourself, which can mean no children' },
      4: { full: 'obstacles to having children', mellow: 'difficulties that can stand in the way of having children' },
      10: { full: 'work and status taking the place of children', mellow: 'work and responsibilities that leave too little room for children' }
    },
    tail: { full: 'Expect a long delay. It may not happen.', mellow: 'It may take a long time, and it is not assured.' },
    have: { label: 'already has a child', text: 'You already have a child, so your chart is not being asked whether you will have one. This reading does not judge the health or future of your children.' },
    care: 'This is not a medical opinion. If you want a child, a doctor can tell you far more than a chart can.'
  },
  property_purchase: {
    heading: 'A home of your own', subject: 'a home of your own', support: 'having a home of your own',
    good: { 4: 'land and a home', 11: 'getting what you wish for', 12: 'spending money on a purchase' },
    bad: {
      3: { full: 'leaving or giving up a home', mellow: 'moves that can mean giving up a home' },
      10: { full: 'a deal falling through, or selling instead of buying', mellow: 'plans to buy that may not go through' }
    },
    tail: { full: 'Expect a long delay. It may not happen, or you may not keep it.', mellow: 'It may take a long time, it is not assured, and it would need real care to keep.' },
    have: { label: 'already owns a home', text: 'You already own a home, so your chart is not being asked whether you will have one. This reading does not judge whether you will keep it.' },
    care: 'Whatever the chart says, check the papers and your budget before you buy.'
  },
  money: {
    heading: 'Money', subject: 'financial comfort',
    good: MONEY_GOOD, bad: MONEY_BAD,
    tail: { full: 'Expect long periods of money shortage.', mellow: 'Money may be tight for long periods, and it would need careful handling.' },
    deniedNote: { full: 'It points to a lasting shortage of money.', mellow: 'Money may stay tight.' },
    care: 'Please do not invest, borrow or lend because of this reading.'
  },
  monetary_loss: {
    heading: 'Risk of heavy money loss', subject: 'heavy money loss', risk: true,
    good: MONEY_GOOD, bad: MONEY_BAD,
    care: 'Please do not invest, borrow or lend because of this reading.'
  },
  court_result: {
    heading: 'Court case', subject: 'a win in court',
    intro: 'This applies only if you have a court case.',
    good: { 1: 'your own strength in the case', 6: 'beating an opponent', 11: 'getting the result you want' },
    bad: {
      7: { full: 'a stronger opponent', mellow: 'an opponent who is well placed to win' },
      8: { full: 'setbacks, disgrace or penalties', mellow: 'setbacks and possible penalties' },
      12: { full: 'losing the case and the money spent on it', mellow: 'a real chance of losing the case and its costs' }
    },
    tail: { full: 'Expect a long case. You may lose.', mellow: 'The case may take a long time, and you should be ready for it not to go your way.' },
    deniedNote: { full: 'It points to losing.', mellow: 'Please be ready for it not to go your way.' },
    care: 'Follow your lawyer\'s advice. Do not start, delay or drop a case because of this reading.'
  },
  health_issue: {
    heading: 'Health', subject: 'serious illness', risk: true, neverDates: true,
    good: HEALTH_GOOD,
    bad: {
      6: { full: 'illness', mellow: 'periods of ill health' },
      8: { full: 'a serious or sudden health crisis', mellow: 'a health problem that would need prompt attention' },
      12: { full: 'a stay in hospital', mellow: 'time in hospital' }
    },
    care: 'This is not a medical opinion, whatever it says. See a doctor about any symptom, keep up your normal check-ups, and do not delay or stop any treatment because of this reading.'
  },
  operation: {
    heading: 'Operation', subject: 'an operation', risk: true, neverDates: true,
    good: HEALTH_GOOD,
    bad: {
      6: { full: 'illness or injury', mellow: 'periods of ill health or an injury' },
      8: { full: 'surgery or a sudden crisis', mellow: 'a problem that may need surgery' },
      12: { full: 'a stay in hospital', mellow: 'time in hospital' }
    },
    care: 'Only a doctor can say whether you need an operation. Do not delay, refuse or ask for one because of this reading.'
  },
  job: {
    heading: 'Job', subject: 'a job', support: 'getting a job',
    good: MONEY_GOOD, bad: WORK_BAD,
    tail: { full: 'Expect a long wait, or long gaps without work.', mellow: 'It may take a long time, there may be gaps, and it is not assured.' },
    have: { label: 'already has a job', text: 'You already have a job, so your chart is not being asked whether you will get one. This reading does not judge how the job goes.' },
    care: 'Please do not resign or turn down work because of this reading.'
  },
  promotion: {
    heading: 'Promotion', subject: 'a promotion', support: 'getting a promotion',
    intro: 'This applies only if you have a job.',
    good: MONEY_GOOD, bad: WORK_BAD,
    tail: { full: 'Expect a long delay. It may not happen.', mellow: 'It may take a long time, and it is not assured.' },
    care: 'Please do not resign because of this reading.'
  },
  job_change: {
    heading: 'Change of job', subject: 'a change of job',
    intro: 'This is only about whether you change jobs, not whether the new job is better.',
    good: { 3: 'a move to something new', 5: 'leaving your present service', 9: 'leaving your present post' },
    bad: {
      2: { full: 'staying for the income', mellow: 'an income that keeps you where you are' },
      4: { full: 'staying in the same place', mellow: 'ties that keep you in the same place' },
      8: { full: 'a move that goes wrong or is blocked', mellow: 'setbacks that can block a move' }
    },
    tail: { full: 'Expect to stay where you are for a long time. It may not happen.', mellow: 'It may take a long time, and it is not assured.' },
    care: 'Please do not resign because of this reading.'
  },
  job_loss: {
    heading: 'Risk of losing your job', subject: 'losing your job', risk: true,
    intro: 'This applies only if you have a job. The same signs can also mean retirement or long leave.',
    good: MONEY_GOOD,
    bad: {
      1: { full: 'losing your position', mellow: 'a change in your position that you may not choose' },
      5: { full: 'leaving service', mellow: 'a possible end to your present service' },
      9: { full: 'losing your present post', mellow: 'a possible end to your present post' },
      12: { full: 'dismissal, suspension or loss', mellow: 'a real chance of being without work' }
    },
    care: 'Please do not resign because of this reading.'
  },
  business: {
    heading: 'Business', subject: 'success in business',
    intro: 'This applies only if you run or start a business.',
    good: { 2: 'savings', 7: 'trade, customers and partners', 10: 'income from your work', 11: 'gains and profit' },
    bad: {
      6: { full: 'working for others instead of yourself, and disputes with partners', mellow: 'employment suiting you better, and disagreements with partners' },
      8: { full: 'debt and sudden losses', mellow: 'sudden expenses and debt' },
      12: { full: 'the business losing money', mellow: 'a real chance that the business costs more than it earns' }
    },
    tail: { full: 'Expect long periods of loss. The business may fail.', mellow: 'It may struggle for long periods, and you should be ready for it not to work out.' },
    deniedNote: { full: 'It points to loss.', mellow: 'Please be ready for a business not to work out.' },
    care: 'Please do not invest, borrow or leave a job for a business because of this reading.'
  },
  education: {
    heading: 'Education', subject: 'success in your education',
    good: STUDY_GOOD, bad: STUDY_BAD,
    tail: { full: 'Expect breaks and failures. You may not finish.', mellow: 'There may be breaks and setbacks, and finishing is not assured.' },
    have: { label: 'education already finished', text: 'You have already finished your education, so your chart is not being asked about it.' },
    care: STUDY_CARE
  },
  higher_education: {
    heading: 'Higher education', subject: 'higher education',
    good: STUDY_GOOD, bad: STUDY_BAD,
    tail: { full: 'Expect a long delay. It may not happen, or you may not finish.', mellow: 'It may take a long time, and starting or finishing is not assured.' },
    have: { label: 'already has a higher degree', text: 'You already have a higher degree, so your chart is not being asked whether you will get one.' },
    care: STUDY_CARE
  },
  competitive_examination: {
    heading: 'Competitive exams', subject: 'success in competitive exams',
    intro: 'This applies only if you sit such an exam.',
    good: { 5: 'a sharp mind', 6: 'beating other candidates', 9: 'higher learning', 11: 'getting the result you want' },
    bad: STUDY_BAD,
    tail: { full: 'Expect several failed attempts. You may not pass.', mellow: 'It may take several attempts, and passing is not assured.' },
    care: STUDY_CARE
  },
  foreign_travel: {
    heading: 'Travel abroad', subject: 'travel abroad',
    good: { 3: 'journeys', 9: 'long journeys', 12: 'foreign places' },
    bad: {
      2: { full: 'family keeping you back', mellow: 'family ties that keep you near them' },
      4: { full: 'staying at home', mellow: 'a strong pull to stay at home' }
    },
    tail: { full: 'Expect a long delay. It may not happen.', mellow: 'It may take a long time, and it is not assured.' },
    have: { label: 'has already been abroad', text: 'You have already been abroad, so your chart is not being asked whether you will go.' },
    care: TRAVEL_CARE
  },
  foreign_settlement: {
    heading: 'Settling abroad', subject: 'a life settled abroad', support: 'settling abroad',
    good: { 3: 'leaving your home place', 9: 'long journeys', 12: 'foreign places' },
    bad: {
      1: { full: 'staying near your own place', mellow: 'a wish to stay near your own place' },
      4: { full: 'staying at home, or coming back', mellow: 'a strong pull to stay at home, or to come back' },
      6: { full: 'work in your home country instead', mellow: 'work that keeps you in your home country' }
    },
    tail: { full: 'Expect a long delay. It may not happen, or you may come back.', mellow: 'It may take a long time, it is not assured, and you may come back.' },
    have: { label: 'already lives abroad', text: 'You already live abroad, so your chart is not being asked whether you will settle there. This reading does not judge whether you will stay.' },
    care: TRAVEL_CARE
  }
};

// The answer for a wanted event: [status][grade] in both wordings.
function wantedAnswer(t, statusKey, grade, unmet) {
  const s = t.subject, support = t.support || s, S = s[0].toUpperCase() + s.slice(1);
  if (unmet.length) {
    const against = grade === 'Bad';
    return {
      full: `Your chart does not promise ${s}. There is some sign of it, but not enough to say yes${against ? ', and the rest of the chart leans against it' : ''}.`,
      mellow: `Your chart does not give a clear sign of ${s}. There is some sign, but not enough, so I cannot say yes${against ? ', and the other signs lean away from it' : ''}.`
    };
  }
  const note = tone => t.deniedNote ? ' ' + t.deniedNote[tone] : '';
  return {
    promised: {
      Excellent: both(`Your chart promises ${s}, and the support for it is very strong.`),
      Good: both(`Your chart promises ${s}, and the support for it is good.`)
    },
    obstructed: {
      Good: { full: `Your chart promises ${s}, but with obstacles. The signs for it are stronger than the signs against it.`, mellow: `Your chart supports ${support}. The path may not be smooth, but the signs for it are stronger than the signs against it.` },
      Average: { full: `Your chart promises ${s}, but the signs for and against it are almost equal. Expect delay and difficulty.`, mellow: `Your chart supports ${support}, but not easily. The signs for and against it are close to equal, so it is likely to take time and effort.` },
      Bad: { full: `${S} is possible, but your chart is mostly against it. ${t.tail && t.tail.full}`, mellow: `${S} is possible, but your chart shows more signs against it than for it. ${t.tail && t.tail.mellow}` }
    },
    denied: {
      Bad: { full: `Your chart does not promise ${s}. The rule that decides this says no.${note('full')}`, mellow: `Your chart does not show support for ${support}, and I do not want to give you false hope about it.${note('mellow')}` },
      Worse: { full: `Your chart does not promise ${s}. The rule that decides this says no, and the rest of the chart leans against it too.${note('full')}`, mellow: `Your chart does not show support for ${support}, and the other signs do not help either. I do not want to give you false hope about it.${note('mellow')}` }
    },
    none: {
      Average: { full: `Your chart does not promise ${s}. The planet that decides this points neither to it nor against it, so I cannot say yes.`, mellow: `Your chart does not give a clear sign of ${s}. It is not a firm no, but I cannot say yes.` },
      Bad: { full: `Your chart does not promise ${s}. The planet that decides this gives no sign of it, and the rest of the chart leans against it.`, mellow: `Your chart does not give a clear sign of ${s}, and the other signs lean away from it. I cannot say yes.` }
    }
  }[statusKey][grade];
}

// The answer for a risk. Grades run from Worse (high risk) to Excellent (safe).
function riskAnswer(t, statusKey, grade) {
  const s = t.subject;
  return {
    promised: {
      Worse: { full: `Your chart points strongly to ${s}, and shows little to protect you from it.`, mellow: `Your chart shows a strong tendency towards ${s}, with little to balance it. Please take this seriously and be careful.` },
      Bad: { full: `Your chart points to ${s}. The planet that decides this gives no protection, though other parts of the chart help a little.`, mellow: `Your chart shows a tendency towards ${s}, with only a little help from other parts of the chart. Please be careful.` }
    },
    obstructed: {
      Bad: { full: `Your chart points to ${s}. There is some protection, but the risk is stronger.`, mellow: `Your chart shows a tendency towards ${s}. There is some protection, but the risk is the stronger side, so please be careful.` },
      Average: { full: `Your chart shows a real risk of ${s}, with about equal protection against it.`, mellow: `Your chart shows some risk of ${s}, and about equal protection against it.` },
      Good: both(`Your chart shows some risk of ${s}, but the protection against it is stronger.`)
    },
    denied: {
      Excellent: both(`Your chart does not point to ${s}, and the protection against it is very strong.`),
      Good: both(`Your chart does not point to ${s}, and the protection against it is good.`)
    },
    none: {
      Average: both(`Your chart gives no clear sign of ${s}, but it does not show strong protection either.`),
      Good: both(`Your chart gives no clear sign of ${s}, and it shows some protection against it.`)
    }
  }[statusKey][grade];
}

function minutesText(n) { return n === 1 ? '1 minute' : `${n} minutes`; }

function monthText(date) {
  return date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function joinPhrases(list) {
  return list.length > 1 ? `${list.slice(0, -1).join('; ')}; and ${list[list.length - 1]}` : list[0];
}

function readingItem(title, full, mellow, softened) {
  return { title, full, mellow, softened: full === mellow ? null : softened };
}

// input: { verdict, ratingKey (null = could not be checked), minutes,
//          includeDates, timing (findEventWindows result or null), already }
// Returns { heading, withheld, items: [{ title, full, mellow, softened }] }.
// softened says what the gentle version changed; null when both are the same.
function buildClientReading(eventKey, input) {
  const text = CLIENT_READING_TEXT[eventKey];
  const { verdict, ratingKey, minutes } = input;
  const items = [];
  const add = (...args) => items.push(readingItem(...args));
  const same = (title, s) => add(title, s, s);
  const reading = { heading: text.heading, withheld: null, items };

  if (input.already && text.have) {
    reading.withheld = 'already';
    same('The answer', text.have.text);
    return reading;
  }

  if (ratingKey === 'unsafe') {
    reading.withheld = 'unsafe';
    const topic = text.risk ? `whether your chart shows a risk of ${text.subject}` : `whether your chart promises ${text.subject}`;
    add('The answer',
      `I cannot tell you ${topic}. If your birth time is wrong by even ${minutesText(minutes)}, the answer can turn into its opposite.`,
      `I cannot give you a reliable answer yet on ${topic}, because it depends on your exact birth time.`,
      'Does not say that a small error can reverse the answer.');
    same('What would help', 'Please look for a written record of your birth time, such as a hospital record or birth certificate.');
    if (text.care) same('Please note', text.care);
    return reading;
  }

  const answer = (text.risk ? riskAnswer : wantedAnswer)(text, verdict.statusKey, verdict.grade.label, verdict.unmet);
  const intro = text.intro ? text.intro + ' ' : '';
  add('The answer', `${intro}${answer.full} Grade: ${verdict.grade.label} (${verdict.score} out of 100${text.risk ? ', where 100 is the safest' : ''}).`, intro + answer.mellow,
    answer.full === answer.mellow ? 'Leaves out the grade and score.' : 'Gentler words. Leaves out the grade and score.');

  const { giving, denying } = verdict.decider;
  const goodHouses = text.risk ? denying : giving, badHouses = text.risk ? giving : denying;
  if (goodHouses.length) {
    const weak = verdict.unmet.length && !text.risk ? ' On its own, this is not enough.' : '';
    same(text.risk ? 'What protects you' : 'What supports it', `Your chart links the deciding planet to: ${joinPhrases(goodHouses.map(h => text.good[h.house]))}.${weak}`);
  }
  if (badHouses.length) {
    const phrases = tone => joinPhrases(badHouses.map(h => text.bad[h.house][tone]));
    const weak = verdict.unmet.length && text.risk ? ' On its own, this is not enough to call it a risk.' : '';
    add(text.risk ? 'Where the risk comes from' : 'What works against it',
      `The deciding planet ${goodHouses.length ? 'also points' : 'points'} to: ${phrases('full')}.${weak}`,
      `Please be aware of: ${phrases('mellow')}.${weak}`, 'Gentler words for the same obstacles.');
  }

  if (input.includeDates) {
    if (text.neverDates) {
      same('When', 'I do not give dates for health matters.');
    } else if (!isPromised(verdict)) {
      same('When', `I am not giving any dates, because the chart ${text.risk ? 'does not show this risk' : 'does not promise this'}.`);
    } else if (input.timing) {
      const { windows, searchStart, searchEnd } = input.timing;
      const range = `${monthText(searchStart)} to ${monthText(searchEnd)}`;
      const list = windows.slice(0, 3).map(w => `${monthText(w.start)} to ${monthText(w.end)} (${w.band.label.toLowerCase()})`);
      const kind = text.risk ? 'riskiest' : 'most supportive', one = text.risk ? 'risky' : 'supportive';
      const found = list.length
        ? `Looking at ${range}, the ${list.length > 1 ? `${kind} periods are` : `only ${one} period is`}: ${list.join('; ')}.`
        : `Looking at ${range}, I found no ${one} period.`;
      add('When', `${found} Do not rely on ${list.length ? 'these dates' : 'this'}: when this method for dates was tested on weddings, it did no better than chance.`,
        `${found} Please treat this as a rough possibility only, because the method for dates is not reliable enough yet.`, 'Leaves out the test result for dates.');
    } else {
      same('When', 'I could not work out dates, because the birth details are incomplete.');
    }
  }

  const time = {
    firm: tone => `The answer stays the same if your birth time is wrong by up to ${minutesText(minutes)}.`,
    strength: tone => `If your birth time is wrong by up to ${minutesText(minutes)}, the basic answer stays the same, but ${tone === 'full' ? 'the grade' : 'its strength'} and the ${text.risk ? 'protection' : 'obstacles'} can change.`
  }[ratingKey] || (() => 'I could not check how much this answer depends on your exact birth time.');
  const care = text.care ? ' ' + text.care : '';
  add('How sure is this', `${time('full')} ${text.test || 'This rule has not been tested on any real case.'}${care}`, time('mellow') + care, text.test ? 'Leaves out the test figures.' : 'Leaves out that this rule is untested.');
  return reading;
}

// Said once at the end of the reading, whatever the topics.
function buildClientClosing(includeDates) {
  const items = [];
  if (!includeDates) {
    items.push(readingItem('Dates', 'I am not giving any dates. When this method for dates was tested on weddings, it did no better than chance.',
      'I am not giving any dates, because the method for dates is not reliable enough yet.', 'Leaves out the test result for dates.'));
  }
  const s = 'This is an astrological opinion, not a proven prediction. Please do not make an important decision on it alone.';
  items.push(readingItem('Please remember', s, s, null));
  return items;
}

if (typeof module !== 'undefined') {
  module.exports = { CLIENT_READING_LOGIC_TEXT, CLIENT_READING_TEXT, buildClientReading, buildClientClosing };
}
