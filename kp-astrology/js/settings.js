// App settings: the astronomical choices that affect every calculation in
// this app, made explicit and persisted instead of buried as hardcoded
// constants. Persisted to localStorage so they survive a page reload.
//
// IMPORTANT: only options actually implemented elsewhere in the app are
// selectable here. Adding a new ayanamsa or house system means implementing
// its formula in ephemeris.js / placidusCusps.js first, then adding it to
// the AVAILABLE_* lists below — this file never invents behavior other
// modules don't have.

const SETTINGS_LOGIC_TEXT = [
  ['Settings — Logic and Sequence'],
  [''],
  ['1. Every chart calculation in this app depends on four choices: Ayanamsa (sidereal offset), House System, Node Method (Rahu/Ketu), and the birth Timezone mode — all previously hardcoded in code, now explicit and shown here.'],
  ['2. Settings persist locally (in this browser) between sessions, so they don\'t need re-selecting every time.'],
  ['3. Only options with a real, implemented formula are selectable — this app will not offer a setting it can\'t actually compute.'],
  [''],
  ['Ayanamsa: Krishnamurti is the KP standard and the default. Lahiri is about 5.8 arc-minutes larger. The difference is small but it changes some cusp sub lords and moves dasha dates by 16 to 53 days, so use one setting for all your KP work. Saving a change recalculates a chart that was generated from birth details. A chart you uploaded or typed in keeps its own values.'],
  ['Houses are Placidus and Rahu/Ketu use the Mean Node, computed by Swiss Ephemeris (js/swissephBridge.js) once it loads, or by this app\'s own astronomy-engine-based fallback otherwise (see the engine status line at the top of the page).']
];

const SETTINGS_STORAGE_KEY = 'kpAstrologyAppSettings';

const AVAILABLE_AYANAMSAS = [
  { id: 'krishnamurti', label: 'Krishnamurti (KP standard)', implemented: true },
  { id: 'lahiri', label: 'Lahiri (Chitrapaksha)', implemented: true }
];
const AVAILABLE_HOUSE_SYSTEMS = [
  { id: 'placidus', label: 'Placidus — implemented', implemented: true }
];
const AVAILABLE_NODE_METHODS = [
  { id: 'mean', label: 'Mean Node (KP standard) — implemented', implemented: true },
  { id: 'true', label: 'True Node — not currently implemented', implemented: false }
];

const DEFAULT_SETTINGS = {
  ayanamsa: 'krishnamurti',
  houseSystem: 'placidus',
  nodeMethod: 'mean'
};

// Settings saved before version 2 always held 'lahiri', because it was the
// only option then. That was not a choice, so it is not carried forward.
const SETTINGS_VERSION = 2;

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const saved = JSON.parse(raw);
    if (!(saved.settingsVersion >= SETTINGS_VERSION)) delete saved.ayanamsa;
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch (e) {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...settings, settingsVersion: SETTINGS_VERSION }));
  } catch (e) {
    // localStorage unavailable (e.g. private browsing) — settings just won't persist this run.
  }
}

// One-line human-readable summary, meant to be shown alongside any chart's
// results so it's always clear which settings produced it.
function describeSettings(settings) {
  const ayanamsa = AVAILABLE_AYANAMSAS.find(a => a.id === settings.ayanamsa);
  const houseSystem = AVAILABLE_HOUSE_SYSTEMS.find(h => h.id === settings.houseSystem);
  const nodeMethod = AVAILABLE_NODE_METHODS.find(n => n.id === settings.nodeMethod);
  return `Ayanamsa: ${ayanamsa ? ayanamsa.label.split(' — ')[0] : settings.ayanamsa} · `
    + `Houses: ${houseSystem ? houseSystem.label.split(' — ')[0] : settings.houseSystem} · `
    + `Node: ${nodeMethod ? nodeMethod.label.split(' — ')[0] : settings.nodeMethod}`;
}

if (typeof module !== 'undefined') {
  module.exports = {
    SETTINGS_LOGIC_TEXT, SETTINGS_STORAGE_KEY,
    AVAILABLE_AYANAMSAS, AVAILABLE_HOUSE_SYSTEMS, AVAILABLE_NODE_METHODS, DEFAULT_SETTINGS,
    loadSettings, saveSettings, describeSettings
  };
}
