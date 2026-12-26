// ---------------------------------------------------------------------------
// Spa availability under an external heating controller (`availability`, YAML only)
// ---------------------------------------------------------------------------
import { domainOf, norm } from "./helpers.js";

// What the heating of a spa can be doing. "idle" (it does not heat, nothing more is known) becomes "holding" or
// "waiting" once the water is compared with its target.
export const HEAT_KEYS = ["heating", "waiting", "suspended", "holding", "idle", "off"];
// The words a controller may use, whole (English and French); any other value is shown as it is, unless
// `availability.states` says what it means.
export const HEAT_WORDS = {
  heating: ["heating", "heat", "preheating", "on", "chauffe", "en_chauffe"],
  waiting: ["waiting", "wait", "pending", "scheduled", "en_attente", "attente"],
  suspended: ["suspended", "paused", "inhibited", "blocked", "suspendu", "suspendue", "en_pause"],
  holding: ["holding", "hold", "maintaining", "at_temperature", "maintien", "en_maintien", "maintien_de_temperature"],
  idle: ["idle", "standby"],
  off: ["off", "arret", "eteint"],
};
const slug = (v) => norm(v).trim().replace(/[\s-]+/g, "_");

// A mapping of the options: an entity id, or `{ entity, attribute, unit, name, icon }`.
export const mappingOf = (x) => {
  const o = typeof x === "string" ? { entity: x } : x && typeof x === "object" && !Array.isArray(x) ? x : null;
  return o && typeof o.entity === "string" && o.entity ? o : null;
};
export const mappingsOf = (x) => (Array.isArray(x) ? x : [x]).map(mappingOf).filter(Boolean);

// The value of a mapping: `status` is "ok", "unknown" or "unavailable" (an entity that does not exist included). An
// entity that is itself unknown can keep old attributes: they are then unknown too (#52).
export const readMapping = (hass, map) => {
  const s = hass.states?.[map.entity];
  if (!s || s.state === "unavailable") return { s, value: null, status: "unavailable" };
  const value = map.attribute ? s.attributes?.[map.attribute] : s.state;
  const none = s.state === "unknown" || value === undefined || value === null || (typeof value === "object" && !Array.isArray(value)) || ["", "unknown", "unavailable"].includes(String(value).trim());
  return none ? { s, value: null, status: "unknown" } : { s, value, status: "ok" };
};

// The heating state of a controller's value: the `states` option first, then the usual words; null when it is neither.
// The "off" of a relay or of a binary sensor only says that the spa does not heat now.
export const heatKeyOf = (value, domain, states) => {
  const v = slug(value);
  for (const [k, key] of Object.entries(states && typeof states === "object" ? states : {})) if (slug(k) === v && HEAT_KEYS.includes(key)) return key;
  if (v === "off" && ["binary_sensor", "switch", "input_boolean"].includes(domain)) return "idle";
  return HEAT_KEYS.find((key) => HEAT_WORDS[key].includes(v)) || null;
};

// The heating state of a thermostat, from its hvac_action alone: its mode says what it may do, not what it does.
export const climateKeyOf = (s) => {
  if (s.state === "off") return "off";
  const action = s.attributes?.hvac_action;
  return { heating: "heating", preheating: "heating", idle: "idle", off: "off" }[action] || (action ? null : "unknown");
};

// Milliseconds a time zone is ahead of UTC at a given time.
export const zoneOffset = (ms, timeZone) => {
  const p = {};
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  for (const { type, value } of parts.formatToParts(new Date(ms))) p[type] = Number(value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
};

// A date and time as text, in ms (NaN when it is none). Without an offset it is Home Assistant's time, not the browser's.
export const parseDateTime = (text, timeZone) => {
  const iso = text.replace(" ", "T");
  if (!timeZone || /(Z|[+-]\d\d:?\d\d)$/i.test(iso)) return Date.parse(iso);
  const utc = Date.parse(`${iso}Z`);
  if (!Number.isFinite(utc)) return utc;
  try {
    return utc - zoneOffset(utc - zoneOffset(utc, timeZone), timeZone);
  } catch {
    return Date.parse(iso);
  }
};

// A time given by the controller: `at` (ms) for a date and time, `hours` for a duration (with its unit), `text` for a
// clock time without its day or words, shown as they are. Null when it cannot be read (a number without a unit).
export const readTime = (read, map, timeZone) => {
  if (read.status !== "ok") return null;
  const a = read.s.attributes || {};
  if (!map.attribute && domainOf(map.entity) === "input_datetime") {
    if (a.has_date && a.has_time && Number.isFinite(a.timestamp)) return { at: a.timestamp * 1000 };
    return { text: a.has_date ? String(read.value) : String(read.value).slice(0, 5) };
  }
  const v = String(read.value).trim();
  if (/^-?\d+([.,]\d+)?$/.test(v)) {
    const unit = String(map.unit || (map.attribute ? "" : a.unit_of_measurement) || "").toLowerCase();
    const n = parseFloat(v.replace(",", "."));
    const per = { d: 24, h: 1, min: 1 / 60, s: 1 / 3600 }[unit];
    return per && n >= 0 ? { hours: n * per } : null;
  }
  if (/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(v)) {
    const at = parseDateTime(v, timeZone);
    return Number.isFinite(at) ? { at } : null;
  }
  return { text: /^\d{1,2}:\d\d:\d\d$/.test(v) ? v.slice(0, -3) : v };
};

// History points in time order, from compressed ({ s, lc / lu } in seconds) or full states.
export const historyPoints = (list) =>
  (list || [])
    .map((i) => ({ s: i.s ?? i.state, t: Number.isFinite(i.lc ?? i.lu) ? (i.lc ?? i.lu) * 1000 : Date.parse(i.last_changed ?? i.last_updated ?? "") }))
    .filter((p) => Number.isFinite(p.t) && p.s !== undefined)
    .sort((a, b) => a.t - b.t);

// The controller's forecast before the heating was last suspended or resumed: `{ t, suspended, before }` (ms), or null
// without such a change, or when no forecast still ahead was recorded then. Unknown states are not a change. The
// forecast in force a few seconds earlier is taken: a controller updates its entities together.
export const SHIFT_MARGIN = 5000;
export const forecastBefore = (states, forecasts, isSuspended) => {
  let last = null;
  let change = null;
  for (const p of states) {
    if (["unknown", "unavailable", ""].includes(p.s)) continue;
    const suspended = isSuspended(p.s);
    if (last !== null && suspended !== last) change = { t: p.t, suspended };
    last = suspended;
  }
  if (!change) return null;
  const before = Date.parse(forecasts.filter((p) => p.t <= change.t - SHIFT_MARGIN).at(-1)?.s);
  return Number.isFinite(before) && before >= change.t ? { ...change, before } : null;
};
