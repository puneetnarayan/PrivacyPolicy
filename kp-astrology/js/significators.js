// KP significators: the standard 4-level hierarchy per house (1-12),
// strongest to weakest:
//   Level A: planets placed in the STAR OF an occupant of the house
//   Level B: occupants of the house
//   Level C: planets placed in the STAR OF the owner of the house
//   Level D: owner of the house (sign lord of the cusp)
//
// The rule behind it: a planet gives the results of the houses its STAR LORD
// occupies and owns, ahead of the houses it occupies and owns itself.
//
// Rahu and Ketu own no sign. They act as agents for the lord of the sign they
// are in and for any planet conjunct them, so those planets' houses count as
// the node's own (and pass on to any planet in the node's star).
//
// Expects:
//   planets: [{ name, sign, house, starLord, subLord, subSubLord, retrograde, longitude? }]
//   cusps:   [{ house, sign, starLord, subLord, subSubLord }]  (house 1-12)

// Single source of truth for how significators are derived — kept as data so
// the UI/exports can show the exact rule instead of duplicating this text.
const SIGNIFICATOR_LOGIC_TEXT = [
  ['KP Significators — Logic and Sequence'],
  [''],
  ['For each house (1-12), significators are collected in this order, strongest to weakest:'],
  ['A. Planets in the star of an occupant: any planet whose nakshatra star lord sits in that house.'],
  ['B. Occupants: planets physically placed in that house.'],
  ['C. Planets in the star of the owner: any planet whose nakshatra star lord owns that house.'],
  ['D. Owner: the ruling planet of the house cusp\'s sign.'],
  [''],
  ['In other words, a planet first gives the results of the houses its STAR LORD occupies and owns, then those of the houses it occupies and owns itself.'],
  ['Rahu and Ketu own no sign, so they act as agents: a node takes on the houses occupied and owned by the lord of the sign it is in, and by any planet conjunct it. Planets in the star of a node receive those houses too.'],
  ['The four levels are combined and de-duplicated into one "All Significators" list per house, strongest first.'],
  [''],
  ['Caveat: some KP teachers also let a node act for planets that ASPECT it. That is not applied here. Whether an event is promised at all is decided by the cusp\'s sub lord (see the Event Verdict tab), not by this list alone.']
];

const NODE_NAMES = ['Rahu', 'Ketu'];

// Node representation (Rahu/Ketu), as two separately labeled conventions.
// Uses exact-longitude conjunction (same CONJUNCTION_ORB test
// planetaryRelations.js applies elsewhere) when longitude is available on
// both records, else falls back to same-house placement.
function nodeRepresentation(nodePlanet, planets) {
  const signLordConvention = SIGN_LORD[nodePlanet.sign] || null;
  const nodeLon = parseFloat(nodePlanet.longitude);
  let conjunctConvention, conjunctMethod;
  if (!isNaN(nodeLon) && typeof angularSeparation === 'function' && typeof CONJUNCTION_ORB === 'number') {
    conjunctConvention = planets
      .filter(p => p.name !== nodePlanet.name && !isNaN(parseFloat(p.longitude)) &&
        angularSeparation(parseFloat(p.longitude), nodeLon) <= CONJUNCTION_ORB)
      .map(p => p.name);
    conjunctMethod = 'exact longitude, same rule as Planetary Relations';
  } else {
    conjunctConvention = planets
      .filter(p => p.name !== nodePlanet.name && Number(p.house) === Number(nodePlanet.house))
      .map(p => p.name);
    conjunctMethod = 'same house placement (exact longitude not available)';
  }
  return { signLordConvention, conjunctConvention, conjunctMethod };
}

// { Rahu: [planets it acts for], Ketu: [...] } — only for nodes in the chart.
function nodeAgencyMap(planets) {
  const map = {};
  planets.filter(p => NODE_NAMES.includes(p.name)).forEach(node => {
    const r = nodeRepresentation(node, planets);
    map[node.name] = dedupe([r.signLordConvention, ...r.conjunctConvention])
      .filter(n => n && !NODE_NAMES.includes(n));
  });
  return map;
}

function buildSignificators(planets, cusps) {
  const agency = nodeAgencyMap(planets);
  const nodesActingFor = names => Object.keys(agency).filter(node =>
    !names.includes(node) && agency[node].some(p => names.includes(p)));
  const planetsInStarOf = lords => planets.filter(p => lords.includes(p.starLord)).map(p => p.name);

  const byHouse = {};
  for (let h = 1; h <= 12; h++) {
    const cusp = cusps.find(c => Number(c.house) === h);
    const occupants = planets.filter(p => Number(p.house) === h).map(p => p.name);

    const ownerSign = cusp ? cusp.sign : null;
    const ownerLord = ownerSign ? SIGN_LORD[ownerSign] : null;
    const owners = ownerLord ? [ownerLord] : [];

    const nodeAgentsOfOccupants = nodesActingFor(occupants);
    const nodeAgentsOfOwners = nodesActingFor(owners);

    const levels = [
      ['A', planetsInStarOf([...occupants, ...nodeAgentsOfOccupants])],
      ['B', [...occupants, ...nodeAgentsOfOccupants]],
      ['C', planetsInStarOf([...owners, ...nodeAgentsOfOwners])],
      ['D', [...owners, ...nodeAgentsOfOwners]]
    ];
    // Strongest level at which each planet signifies this house.
    const levelByPlanet = {};
    levels.forEach(([level, names]) => names.forEach(n => {
      if (!levelByPlanet[n]) levelByPlanet[n] = level;
    }));

    byHouse[h] = {
      house: h,
      cuspSign: ownerSign,
      occupants,
      owners,
      inStarOfOccupants: levels[0][1],
      inStarOfOwners: levels[2][1],
      nodeAgentsOfOccupants,
      nodeAgentsOfOwners,
      levelByPlanet,
      // Combined, de-duplicated significator list, strongest first.
      allSignificators: dedupe(levels.flatMap(([, names]) => names))
    };
  }
  return byHouse;
}

function dedupe(arr) {
  return [...new Set(arr)];
}

// Reverse index: every house a given planet signifies, at any level.
function planetSignificatorHouses(significatorsByHouse, planetName) {
  const houses = [];
  for (const h of Object.keys(significatorsByHouse)) {
    const s = significatorsByHouse[h];
    if (s.allSignificators.includes(planetName)) houses.push(Number(h));
  }
  return houses.sort((a, b) => a - b);
}

// Same reverse index with the strongest level per house and a plain-language
// reason for it: [{ house, level, reason }].
function explainPlanetHouses(planets, significatorsByHouse, planetName) {
  const planet = planets.find(p => p.name === planetName);
  const star = planet ? planet.starLord : null;
  const agency = nodeAgencyMap(planets);
  const describe = (name, group, verb) => {
    if (group.includes(name)) return `${verb} house`;
    const actsFor = (agency[name] || []).filter(p => group.includes(p));
    return `acts for ${actsFor.join(' and ')}, which ${verb} house`;
  };
  return planetSignificatorHouses(significatorsByHouse, planetName).map(house => {
    const s = significatorsByHouse[house];
    const level = s.levelByPlanet[planetName];
    const viaStar = level === 'A' || level === 'C';
    const [group, verb] = level === 'A' || level === 'B' ? [s.occupants, 'occupies'] : [s.owners, 'owns'];
    const subject = viaStar ? (star === planetName ? `${planetName} (in its own star)` : `its star lord ${star}`) : planetName;
    return { house, level, reason: `${subject} ${describe(viaStar ? star : planetName, group, verb)} ${house}` };
  });
}

if (typeof module !== 'undefined') {
  module.exports = {
    buildSignificators, planetSignificatorHouses, explainPlanetHouses,
    nodeRepresentation, nodeAgencyMap, SIGNIFICATOR_LOGIC_TEXT
  };
}
