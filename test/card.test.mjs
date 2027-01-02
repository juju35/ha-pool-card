import assert from "node:assert/strict";
import { test } from "node:test";
import { availabilityConfig, devices, entities, hotTubConfig, poolConfig, problems, pumpHistory, saunaConfig, saunaDoor, saunaReady, spaConfig, spaHeating, spaSuspended, states } from "../scripts/mock-states.mjs";
import { load } from "./load.mjs";

const pc = load();

const makeHass = (overrides = {}, extra = {}) => {
  const st = { ...states };
  for (const [id, o] of Object.entries(overrides)) st[id] = { ...st[id], ...o };
  const calls = [];
  const ws = [];
  return {
    calls,
    ws,
    states: st,
    entities,
    devices,
    language: "en",
    config: { unit_system: { temperature: "°C" } },
    callService: (...a) => calls.push(a),
    callWS: async (msg) => {
      ws.push(msg);
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      return pumpHistory(d.getTime());
    },
    ...extra,
  };
};

const newCard = (config = poolConfig, hass = makeHass(), Card = pc.PoolCard) => {
  const card = new Card();
  card.setConfig(config);
  card.hass = hass;
  return card;
};
const html = (card) => card.shadowRoot.innerHTML;
const click = (card, dataset, path = []) => card._onClick({ composedPath: () => [{ dataset }, ...path], stopPropagation() {} });
const tick = () => new Promise((r) => setTimeout(r, 0));
const plain = (v) => JSON.parse(JSON.stringify(v));

test("roles are discovered from the device whatever the entity ids, the options complete them", () => {
  const hass = makeHass();
  const pool = pc.setupOf(hass, poolConfig);
  assert.equal(pool.roles.ph, "sensor.piscine_ph");
  assert.equal(pool.roles.orp, "sensor.piscine_orp");
  assert.equal(pool.roles.water_temperature, "sensor.piscine_temperature");
  assert.equal(pool.roles.filtration_time, "sensor.piscine_duree_filtration");
  assert.equal(pool.roles.filtration_target, "sensor.piscine_recommandation");
  assert.equal(pool.roles.pump, "switch.pompe_piscine");
  const spa = pc.setupOf(hass, spaConfig);
  assert.deepEqual(plain(spa.roles), {
    water_temperature: "sensor.spa_temperature",
    ph: "sensor.spa_ph",
    chlorine: "sensor.spa_chlore",
    tds: "sensor.spa_tds",
    pump: "switch.spa_pompe",
    heat_pump: "climate.spa_chauffage",
    light: "light.spa_lumiere",
  });
});

test("with no option at all, the device with the most water sensors is picked", () => {
  const hass = makeHass();
  assert.ok(["pool", "spa"].includes(pc.autoDevice(hass)));
  assert.deepEqual(plain(pc.PoolCard.getStubConfig(hass)), { device: pc.autoDevice(hass) });
  assert.equal(pc.setupOf(hass, { device: "Nowhere" }).error, "unknown_device");
  assert.equal(pc.setupOf({ ...hass, entities: {}, devices: {} }, {}).error, "no_entities");
});

test("a few role names from other integrations and languages", () => {
  const hass = {
    entities: {},
    states: {
      "sensor.flipr_red_ox": { attributes: { unit_of_measurement: "mV" } },
      "sensor.screenlogic_salt_ppm": { attributes: { unit_of_measurement: "ppm" } },
      "sensor.omnilogic_air_temperature": { attributes: { device_class: "temperature", unit_of_measurement: "°C" } },
      "sensor.ph_setpoint": { attributes: {} },
      "select.pompe_vitesse": { attributes: {} },
      "switch.eclairage_piscine": { attributes: {} },
      "switch.electrolyseur": { attributes: {} },
      "sensor.pool_battery": { attributes: { device_class: "battery", unit_of_measurement: "%" } },
    },
  };
  assert.equal(pc.roleOf("sensor.flipr_red_ox", hass), "orp");
  assert.equal(pc.roleOf("sensor.screenlogic_salt_ppm", hass), "salt");
  assert.equal(pc.roleOf("sensor.omnilogic_air_temperature", hass), "air_temperature");
  assert.equal(pc.roleOf("sensor.ph_setpoint", hass), null);
  assert.equal(pc.roleOf("select.pompe_vitesse", hass), "pump_speed");
  assert.equal(pc.roleOf("switch.eclairage_piscine", hass), "light");
  assert.equal(pc.roleOf("switch.electrolyseur", hass), "electrolyser");
  assert.equal(pc.roleOf("sensor.pool_battery", hass), null);
});

test("entities of ScreenLogic, IntelliCenter, OmniLogic and dosing controllers get the right role, or none", () => {
  const S = (attributes = {}) => ({ attributes });
  const hass = {
    entities: {},
    states: {
      // ScreenLogic: the chlorinator's salt is salt, not chlorine; supply levels and dosing states are not the measure.
      "sensor.pentair_chlorinator_salt": S({ unit_of_measurement: "ppm" }),
      "sensor.pentair_ph_supply_level": S(),
      "sensor.pentair_orp_dosing_state": S({ device_class: "enum" }),
      "sensor.pentair_ph_last_dose_volume": S({ device_class: "volume", unit_of_measurement: "mL" }),
      "sensor.pentair_super_chlorination_timer": S({ unit_of_measurement: "h" }),
      "sensor.pentair_ph_probe_water_temperature": S({ device_class: "temperature", unit_of_measurement: "°F" }),
      // IntelliCenter: the desired temperature and the tank levels are left out, the superchlorinate switch too.
      "sensor.pool_desired_temp": S({ device_class: "temperature", unit_of_measurement: "°F" }),
      "sensor.intellichem_ph_tank_level": S(),
      "switch.intellichlor_superchlorinate": S(),
      "binary_sensor.pool_pump": S(),
      // OmniLogic: the chlorinator's output in % is the electrolyser, not the chlorine.
      "sensor.omnilogic_chlorinator": S({ unit_of_measurement: "%" }),
      // ESPHome controllers: dosing pumps and the heat pump's relay are not the filtration pump.
      "switch.ph_minus_pump": S(),
      "switch.pompe_doseuse_chlore": S(),
      "switch.heat_pump": S(),
      "switch.pac_piscine": S(),
      "sensor.esp32_temperature": S({ device_class: "temperature", unit_of_measurement: "°C" }),
    },
  };
  const roles = Object.fromEntries(Object.keys(hass.states).map((id) => [id, pc.roleOf(id, hass)]));
  assert.deepEqual(roles, {
    "sensor.pentair_chlorinator_salt": "salt",
    "sensor.pentair_ph_supply_level": null,
    "sensor.pentair_orp_dosing_state": null,
    "sensor.pentair_ph_last_dose_volume": null,
    "sensor.pentair_super_chlorination_timer": null,
    "sensor.pentair_ph_probe_water_temperature": "water_temperature",
    "sensor.pool_desired_temp": null,
    "sensor.intellichem_ph_tank_level": null,
    "switch.intellichlor_superchlorinate": null,
    "binary_sensor.pool_pump": "pump",
    "sensor.omnilogic_chlorinator": "electrolyser",
    "switch.ph_minus_pump": null,
    "switch.pompe_doseuse_chlore": null,
    "switch.heat_pump": null,
    "switch.pac_piscine": null,
    "sensor.esp32_temperature": null,
  });
});

test("a pump that can be commanded wins over its state sensor, and diagnostic water measures are found", () => {
  const hass = {
    devices: { d: { id: "d", name: "Pentair" } },
    entities: {
      "binary_sensor.pool_pump": { entity_id: "binary_sensor.pool_pump", device_id: "d" },
      "switch.pool_pump": { entity_id: "switch.pool_pump", device_id: "d" },
      "sensor.pentair_ph_now": { entity_id: "sensor.pentair_ph_now", device_id: "d", entity_category: "diagnostic" },
      "sensor.pentair_wifi": { entity_id: "sensor.pentair_wifi", device_id: "d", entity_category: "diagnostic" },
    },
    states: {
      "binary_sensor.pool_pump": { state: "on", attributes: {} },
      "switch.pool_pump": { state: "on", attributes: {} },
      "sensor.pentair_ph_now": { state: "7.4", attributes: { unit_of_measurement: "pH" } },
      "sensor.pentair_wifi": { state: "-60", attributes: { device_class: "signal_strength" } },
    },
  };
  assert.deepEqual(plain(pc.setupOf(hass, { device: "d" }).roles), { pump: "switch.pool_pump", ph: "sensor.pentair_ph_now" });
});

test("the status: a cold water alone is not a problem, a salt pool's TDS includes its salt", () => {
  const cold = newCard({ device: "Pool", collapsed: [] }, makeHass({ "sensor.piscine_temperature": { state: "15" }, "sensor.piscine_ph": { state: "7.4" } }));
  // Water fine: the pill in the header icon's colour (accent while filtering, grey at rest), never amber or red.
  assert.match(html(cold), /class="chip (active|idle)"[^>]*title="[^"]+"/);
  assert.doesNotMatch(html(cold), /class="chip (warn|crit)"/);
  assert.doesNotMatch(html(cold), /status_cold/);
  const range = pc.tdsRange(pc.rangeOf("tds", "ppm", "pool"), { v: 3.2, unit: "g/L" }, null);
  assert.deepEqual(plain(range.ideal), [0, 4700]);
  assert.equal(pc.levelOf(range, 4200).cls, "ok");
  // A hot spa gets the health advice, not the algae one.
  const spa = newCard({ ...spaConfig, collapsed: [] }, makeHass({ "sensor.spa_temperature": { state: "40.6" } }));
  assert.match(html(spa), /Water too hot: above 40 °C/);
});

test("levels: ideal, warning margin, critical, cold water", () => {
  const ph = pc.rangeOf("ph", "", "pool");
  assert.equal(pc.levelOf(ph, 7.4).cls, "ok");
  assert.deepEqual(plain(pc.levelOf(ph, 7.7)), { cls: "warn", side: "high" });
  assert.deepEqual(plain(pc.levelOf(ph, 8.0)), { cls: "crit", side: "high" });
  assert.deepEqual(plain(pc.levelOf(ph, 6.9)), { cls: "crit", side: "low" });
  const temp = pc.rangeOf("water_temperature", "°C", "pool");
  assert.deepEqual(plain(pc.levelOf(temp, 15)), { cls: "cold", side: "low" });
  assert.deepEqual(plain(pc.rangeOf("water_temperature", "°F", "spa").ideal), [97, 102]);
  assert.deepEqual(plain(pc.rangeOf("salt", "ppm", "pool").ideal), [2700, 3400]);
  assert.deepEqual(plain(pc.rangeOf("chlorine", "mg/L", "spa").ideal), [3, 5]);
  // Free chlorine: 4 mg/L is a warning in a pool, not an action; 40.5 °C in a spa is critical.
  assert.equal(pc.levelOf(pc.rangeOf("chlorine", "mg/L", "pool"), 4).cls, "warn");
  assert.equal(pc.levelOf(pc.rangeOf("water_temperature", "°C", "spa"), 40.5).cls, "crit");
  // Ideal range of the options, in the unit of the entity.
  assert.deepEqual(plain(pc.rangeOf("ph", "", "pool", { ph_min: 7.0, ph_max: 7.4 }).ideal), [7, 7.4]);
  assert.deepEqual(plain(pc.scaleOf(ph, 9)), [6.6, 9]);
});

test("the full card shows the gauges, the advice and the filtration time of the day", () => {
  const card = newCard();
  const h = html(card);
  for (const label of ["Water temperature", "pH", "ORP (redox)", "Salt"]) assert.match(h, new RegExp(`class="g-label">${label.replace(/[()]/g, "\\$&")}<`));
  assert.match(h, /pH too high: add pH minus/);
  assert.match(h, /class="chip warn"/);
  assert.match(h, /5 hr 15 min of 13 hr/);
  assert.match(h, /Filtering · 5 hr 15 min today/);
  // Equipment folded by default, chevron included.
  assert.match(h, /data-section="equipment" aria-expanded="false"/);
  assert.match(h, /class="scene clickable water-ok running"/);
});

test("problems: the water turns green on a low ORP and the advice says what to do", () => {
  const card = newCard({ ...poolConfig, collapsed: [] }, makeHass(problems));
  const h = html(card);
  assert.match(h, /water-green/);
  assert.match(h, /class="chip crit"/);
  assert.match(h, /ORP too low/);
  assert.match(h, /Salt too low/);
  assert.match(h, /Open · 45 %/);
});

test("without a filtration sensor the pump history gives the time of the day", async () => {
  const hass = makeHass();
  const card = newCard(spaConfig, hass);
  await tick();
  await tick();
  assert.equal(hass.ws[0]?.type, "history/history_during_period");
  assert.deepEqual(plain(hass.ws[0].entity_ids), ["switch.spa_pompe"]);
  assert.ok(pc.runHours(pumpHistory(0)["switch.spa_pompe"], 0, 15.5 * 3600e3) === 4);
  assert.match(html(card), /Filtering · /);
});

test("no pump history (recorder excluded): no filtration time rather than the time since the last try", async () => {
  const hass = makeHass({}, { callWS: async () => Promise.reject(new Error("no history")) });
  const card = newCard(spaConfig, hass);
  await tick();
  await tick();
  card._rt.at -= 30 * 60000;
  card._lastDeps = null;
  card.hass = hass;
  assert.doesNotMatch(html(card), /today/);
  assert.match(html(card), /Filtering</);
});

test("pump, light, cover, heat pump and speed buttons call their services", () => {
  const hass = makeHass({ "climate.pac_piscine": { state: "off", attributes: { hvac_modes: ["off", "heat"], temperature: 28 } } });
  const card = newCard(poolConfig, hass);
  click(card, { action: "pump", entity: "switch.pompe_piscine" });
  click(card, { action: "toggle", entity: "light.eclairage_piscine" });
  click(card, { action: "cover", entity: "cover.volet_piscine" });
  click(card, { action: "heat_pump", entity: "climate.pac_piscine" });
  click(card, { action: "speed", entity: "select.vitesse_pompe", option: "Boost" });
  assert.deepEqual(plain(hass.calls), [
    ["switch", "turn_off", { entity_id: "switch.pompe_piscine" }],
    ["light", "turn_on", { entity_id: "light.eclairage_piscine" }],
    ["cover", "close_cover", { entity_id: "cover.volet_piscine" }],
    ["climate", "set_hvac_mode", { entity_id: "climate.pac_piscine", hvac_mode: "heat" }],
    ["select", "select_option", { entity_id: "select.vitesse_pompe", option: "Boost" }],
  ]);
});

test("a switch or input_boolean can drive the cover (on = closed over the pool)", () => {
  // Auto-discovery: a switch or input_boolean named like a cover takes the cover role.
  const hass = makeHass();
  assert.equal(pc.roleOf("switch.volet_piscine", hass), "cover");
  assert.equal(pc.roleOf("input_boolean.couverture_bassin", hass), "cover");
  // A real cover entity still wins over a switch when both are candidates.
  assert.equal(pc.setupOf(makeHass(), poolConfig).roles.cover, "cover.volet_piscine");

  // Set in the options, the switch is accepted as the cover and its button toggles it: on (closed) opens, off closes.
  const config = { ...poolConfig, cover: "switch.pool_cover" };
  const closed = makeHass({ "switch.pool_cover": { state: "on", attributes: { friendly_name: "Pool cover" } } });
  click(newCard(config, closed), { action: "cover", entity: "switch.pool_cover" });
  assert.deepEqual(plain(closed.calls), [["switch", "turn_off", { entity_id: "switch.pool_cover" }]]);

  const open = makeHass({ "switch.pool_cover": { state: "off", attributes: { friendly_name: "Pool cover" } } });
  const openCard = newCard(config, open);
  click(openCard, { action: "cover", entity: "switch.pool_cover" });
  assert.deepEqual(plain(open.calls), [["switch", "turn_on", { entity_id: "switch.pool_cover" }]]);
  // The open switch shows the close action and no cover line in the hero (as a rolled-back cover does).
  assert.match(html(openCard), /data-action="cover" data-entity="switch\.pool_cover"/);
  assert.doesNotMatch(html(openCard), /· (Closed|closing|opening)/i);
});

test("stopping the pump while the heat pump heats asks first, in a popup at the top of the card", () => {
  const hass = makeHass();
  const card = newCard(poolConfig, hass);
  click(card, { action: "pump", entity: "switch.pompe_piscine" });
  assert.equal(hass.calls.length, 0);
  assert.match(html(card), /class="dialog-open"/);
  assert.match(html(card), /Stop the pump while the heat pump is heating\?/);
  click(card, { action: "confirm_cancel" });
  assert.equal(hass.calls.length, 0);
  // Clicks right after the popup closed are ignored (the second click of a double click).
  click(card, { action: "pump", entity: "switch.pompe_piscine" });
  assert.doesNotMatch(html(card), /class="dialog-open"/);
  card._confirmClosedAt = 0;
  click(card, { action: "pump", entity: "switch.pompe_piscine" });
  click(card, { action: "confirm_ok" });
  assert.deepEqual(plain(hass.calls), [["switch", "turn_off", { entity_id: "switch.pompe_piscine" }]]);
});

test("the off option of a speed select asks first too while the heat pump heats", () => {
  const hass = makeHass({ "select.vitesse_pompe": { state: "Normal", attributes: { options: ["Off", "Eco", "Normal"] } } });
  const card = newCard(poolConfig, hass);
  click(card, { action: "speed", entity: "select.vitesse_pompe", option: "Off" });
  assert.equal(hass.calls.length, 0);
  assert.match(html(card), /class="dialog-open"/);
  click(card, { action: "confirm_ok" });
  assert.deepEqual(plain(hass.calls), [["select", "select_option", { entity_id: "select.vitesse_pompe", option: "Off" }]]);
});

test("a select pump goes to its off option and back to its last speed", () => {
  const sel = { entity_id: "select.pompe", state: "Normal", attributes: { options: ["Off", "Eco", "Normal"] } };
  const hass = makeHass({}, {});
  hass.states["select.pompe"] = sel;
  const card = newCard({ pump: "select.pompe" }, hass);
  click(card, { action: "pump", entity: "select.pompe" });
  assert.deepEqual(plain(hass.calls.at(-1)), ["select", "select_option", { entity_id: "select.pompe", option: "Off" }]);
  hass.states["select.pompe"] = { ...sel, state: "Off" };
  card.hass = { ...hass, states: { ...hass.states } };
  click(card, { action: "pump", entity: "select.pompe" });
  assert.deepEqual(plain(hass.calls.at(-1)), ["select", "select_option", { entity_id: "select.pompe", option: "Normal" }]);
  assert.equal(pc.pumpOn({ entity_id: "select.p", state: "Off" }), false);
  assert.deepEqual(plain(pc.speedsOf(sel, null).options), ["Eco", "Normal"]);
});

test("heat pump target: one step up or down, within its limits, sent after the last tap", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const hass = makeHass();
  const card = newCard(poolConfig, hass);
  click(card, { action: "temp_up", entity: "climate.pac_piscine" });
  assert.deepEqual(plain(hass.calls), []);
  t.mock.timers.tick(pc.TARGET_DEBOUNCE);
  assert.deepEqual(plain(hass.calls), [["climate", "set_temperature", { entity_id: "climate.pac_piscine", temperature: 28.5 }]]);
  // Reported by Home Assistant: the card follows it again, and the next tap starts from there.
  card.hass = makeHass({ "climate.pac_piscine": { attributes: { ...states["climate.pac_piscine"].attributes, temperature: 28.5 } } });
  click(card, { action: "temp_down", entity: "climate.pac_piscine" });
  click(card, { action: "temp_down", entity: "climate.pac_piscine" });
  t.mock.timers.tick(pc.TARGET_DEBOUNCE);
  assert.deepEqual(plain(card.hass.calls), [["climate", "set_temperature", { entity_id: "climate.pac_piscine", temperature: 27.5 }]]);
  // Within its limits.
  const top = makeHass({ "climate.pac_piscine": { attributes: { ...states["climate.pac_piscine"].attributes, temperature: 39.5 } } });
  const c2 = newCard(poolConfig, top);
  for (let i = 0; i < 4; i++) click(c2, { action: "temp_up", entity: "climate.pac_piscine" });
  t.mock.timers.tick(pc.TARGET_DEBOUNCE);
  assert.deepEqual(plain(top.calls), [["climate", "set_temperature", { entity_id: "climate.pac_piscine", temperature: 40 }]]);
});

test("rapid target taps add up: shown at once, one command, a late state does not overwrite them (#48)", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const hass = makeHass();
  const card = newCard({ ...poolConfig, collapsed: [] }, hass);
  for (let i = 0; i < 3; i++) {
    click(card, { action: "temp_up", entity: "climate.pac_piscine" });
    t.mock.timers.tick(pc.TARGET_DEBOUNCE - 100);
  }
  assert.deepEqual(plain(hass.calls), []);
  assert.match(html(card), /class="v pending"[^>]*>29\.5 °C/);
  t.mock.timers.tick(100);
  assert.deepEqual(plain(hass.calls), [["climate", "set_temperature", { entity_id: "climate.pac_piscine", temperature: 29.5 }]]);
  // A state still carrying the old target (or an intermediate one): the provisional target stays.
  card.hass = makeHass({ "climate.pac_piscine": { attributes: { ...states["climate.pac_piscine"].attributes, temperature: 28.5 } } });
  assert.match(html(card), /class="v pending"[^>]*>29\.5 °C/);
  card.hass = makeHass({ "climate.pac_piscine": { attributes: { ...states["climate.pac_piscine"].attributes, temperature: 29.5 } } });
  assert.match(html(card), /class="v"[^>]*>29\.5 °C/);
  // Never reported: back to Home Assistant's target after a while.
  click(card, { action: "temp_up", entity: "climate.pac_piscine" });
  t.mock.timers.tick(pc.TARGET_DEBOUNCE);
  assert.match(html(card), /class="v pending"[^>]*>30.0 °C/);
  t.mock.timers.tick(pc.TARGET_CONFIRM);
  assert.match(html(card), /class="v"[^>]*>29\.5 °C/);
});

test("a target that fails is shown back at the last confirmed one, with a warning", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const hass = makeHass({}, { callService: () => Promise.reject(new Error("offline")) });
  const card = newCard({ ...poolConfig, collapsed: [] }, hass);
  click(card, { action: "temp_up", entity: "climate.pac_piscine" });
  click(card, { action: "temp_up", entity: "climate.pac_piscine" });
  t.mock.timers.tick(pc.TARGET_DEBOUNCE);
  // The rejection is seen in a microtask (the timers are mocked: no setTimeout to wait on).
  for (let i = 0; i < 3; i++) await Promise.resolve();
  const h = html(card);
  assert.match(h, /class="v"[^>]*>28.0 °C/);
  assert.match(h, /class="setpoint-failed" role="alert"/);
  assert.match(h, /Target not applied/);
  t.mock.timers.tick(pc.TARGET_FAILED_SHOWN);
  assert.doesNotMatch(html(card), /class="setpoint-failed"/);
});

test("leaving the page sends the target still adding up", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const hass = makeHass();
  const card = newCard(poolConfig, hass);
  click(card, { action: "temp_up", entity: "climate.pac_piscine" });
  card.disconnectedCallback();
  assert.deepEqual(plain(hass.calls), [["climate", "set_temperature", { entity_id: "climate.pac_piscine", temperature: 28.5 }]]);
});

// A tap on the page: the press and the release (what folds the card, iOS sending no click for a tap on something
// that is not clickable).
const tap = (ev) => {
  pc.fireDocument("pointerdown", ev);
  pc.fireDocument("pointerup", ev);
};

test("sections fold and unfold, and fold back on a click elsewhere on the page", () => {
  const card = newCard();
  card.connectedCallback();
  click(card, { action: "toggle_section", section: "equipment" });
  assert.match(html(card), /data-section="equipment" aria-expanded="true"/);
  assert.match(html(card), /Heat pump/);
  // A click in the more-info dialog opened from the card keeps it.
  tap({ composedPath: () => [{ tagName: "HA-MORE-INFO-DIALOG" }] });
  assert.match(html(card), /data-section="equipment" aria-expanded="true"/);
  // A mouse click sends no fold of its own (the release did it); a press in the card released outside does nothing.
  pc.fireDocument("click", { detail: 1, composedPath: () => [{ tagName: "DIV" }] });
  pc.fireDocument("pointerdown", { composedPath: () => [card] });
  pc.fireDocument("pointerup", { composedPath: () => [{ tagName: "DIV" }] });
  assert.match(html(card), /data-section="equipment" aria-expanded="true"/);
  tap({ composedPath: () => [{ tagName: "DIV" }] });
  assert.match(html(card), /data-section="equipment" aria-expanded="false"/);
  // A keyboard click (no click count) still folds.
  click(card, { action: "toggle_section", section: "equipment" });
  pc.fireDocument("click", { detail: 0, composedPath: () => [{ tagName: "DIV" }] });
  assert.match(html(card), /data-section="equipment" aria-expanded="false"/);
  // Left with a section open and back on the page: folded.
  click(card, { action: "toggle_section", section: "equipment" });
  card.disconnectedCallback();
  card.connectedCallback();
  assert.match(html(card), /data-section="equipment" aria-expanded="false"/);
  card.disconnectedCallback();
});

test("no rewrite under a press: an update waits for the release, a click draws at once", async () => {
  const card = newCard();
  const before = html(card);
  // Pressed: an update (here a section unfolded from elsewhere) is held, the element pressed stays.
  card.shadowRoot.listeners.pointerdown({});
  card._toggled.set("equipment", false);
  card._update();
  assert.equal(html(card), before);
  // Released without a click (dragged away): the pending update is drawn right after.
  card._onPressEnd();
  await new Promise((r) => setTimeout(r, 5));
  assert.match(html(card), /data-section="equipment" aria-expanded="true"/);
  // Pressed then clicked: the click draws what it changes at once.
  card.shadowRoot.listeners.pointerdown({});
  click(card, { action: "toggle_section", section: "equipment" });
  assert.match(html(card), /data-section="equipment" aria-expanded="false"/);
  assert.equal(card._pressing, false);
  // A press marks the pointer as in use (no focus put back), a key the keyboard.
  assert.equal(card._byPointer, true);
  card.shadowRoot.listeners.keydown({ key: "Tab", target: {} });
  assert.equal(card._byPointer, false);
});

test("the mini card shows a summary, its detail button switches to the full card and back", () => {
  const card = newCard(poolConfig, makeHass(), pc.PoolMiniCard);
  card.connectedCallback();
  assert.match(html(card), /class="pill clickable warn"/);
  assert.match(html(card), /class="zoom" data-action="zoom"/);
  assert.doesNotMatch(html(card), /WATER QUALITY|class="gauge/);
  click(card, { action: "zoom" });
  assert.match(html(card), /class="gauge/);
  tap({ composedPath: () => [{ tagName: "DIV" }] });
  assert.doesNotMatch(html(card), /class="gauge/);
  // Left zoomed and back on the page: compact.
  click(card, { action: "zoom" });
  card.disconnectedCallback();
  card.connectedCallback();
  assert.doesNotMatch(html(card), /class="gauge/);
  card.disconnectedCallback();
  const off = newCard({ ...poolConfig, zoom: false }, makeHass(), pc.PoolMiniCard);
  assert.doesNotMatch(html(off), /data-action="zoom"/);
});

test("a click on a value opens its more-info dialog", () => {
  const card = newCard();
  click(card, { entity: "sensor.piscine_ph" });
  assert.equal(card.events.at(-1).type, "hass-more-info");
  assert.equal(card.events.at(-1).detail.entityId, "sensor.piscine_ph");
});

test("buttons are never filled and unavailable equipment cannot be commanded", () => {
  const hass = makeHass({ "switch.pompe_piscine": { state: "unavailable" } });
  const card = newCard(poolConfig, hass);
  assert.match(html(card), /data-action="pump" data-entity="switch.pompe_piscine"[^>]* disabled/);
  click(card, { action: "pump", entity: "switch.pompe_piscine" });
  assert.equal(hass.calls.length, 0);
  const css = html(card).match(/<style>([\s\S]*?)<\/style>/)[1];
  const btn = css.match(/\.btn \{([^}]*)\}/)[1];
  assert.doesNotMatch(btn, /background:\s*var\(--pc-accent\)/);
});

test("the header icon is always shown, in a 40 px round tinted badge, with the status pill on the title line", () => {
  const card = newCard({ ...poolConfig, show_icon: false });
  const h = html(card);
  assert.match(h, /<div class="type-icon warn"><svg/);
  assert.match(h, /<div class="title-row">\s*<div class="name">Pool<\/div>\s*<span class="chip warn"/);
  assert.match(h, /\.type-icon \{ width: 40px; height: 40px; border-radius: 50%;/);
});

test("the scene animates only what runs, and honours reduced motion", () => {
  const still = pc.sceneSvg({ filtering: false, spa: false, heat: false, heatPump: true, light: false, cover: 0, coverMove: "", hasCover: true });
  assert.doesNotMatch(still, /moving|class="flow"|class="flame"|class="glow"|closing/);
  const busy = pc.sceneSvg({ filtering: true, spa: false, heat: true, heatPump: true, light: true, lightColor: "rgb(1,2,3)", cover: 0, coverMove: "closing", hasCover: true });
  for (const k of [/waves moving/, /class="flow"/, /class="flame"/, /class="glow"/, /slats closing/, /heatpump on/]) assert.match(busy, k);
  assert.match(pc.sceneSvg({ filtering: true, spa: true, cover: 0 }), /class="bubbles"/);
  const card = newCard();
  assert.match(html(card), /@media \(prefers-reduced-motion: reduce\)/);
});

test("every language has every English text, and the editor labels resolve", () => {
  const en = Object.keys(pc.STRINGS.en);
  assert.equal(Object.keys(pc.STRINGS).length, 22);
  for (const [l, table] of Object.entries(pc.STRINGS)) assert.deepEqual(Object.keys(table), en, l);
  const card = newCard({ ...poolConfig, language: "fr" });
  assert.match(html(card), /pH trop haut/);
  assert.equal(pc.lang({ language: "pt-BR" }, {}), "pt");
  assert.equal(pc.lang({ language: "sr-Latn" }, {}), "sr-Latn");
});

test("hours and durations", () => {
  assert.equal(pc.fmtHours(5.25, "en"), "5 hr 15 min");
  assert.equal(pc.fmtHours(0.5, "en"), "30 min");
  assert.equal(pc.toHours({ state: "90", attributes: { unit_of_measurement: "min" } }), 1.5);
  assert.equal(pc.kindOf({}, "Garden spa"), "spa");
  assert.equal(pc.kindOf({ kind: "pool" }, "Garden spa"), "pool");
});

test("the visual editor lists the device, the entities (flat in the YAML) and the ideal ranges", () => {
  const ed = new pc.PoolCardEditor();
  ed.setConfig({ type: "custom:pool-card" });
  ed.hass = makeHass();
  const form = ed.children[0];
  assert.ok(form.schema.some((f) => f.name === "device"));
  assert.ok(form.schema.some((f) => f.flatten && f.schema.some((s) => s.name === "ph")));
  assert.ok(form.schema.some((f) => f.name === "ranges" && f.schema.some((s) => s.name === "ph_min")));
  assert.equal(form.computeLabel({ name: "ph_max" }), "pH · max");
  assert.equal(form.data.kind, "auto");
});

test("the mini card editor offers the full card's options, which its detailed view uses, and the zoom button", () => {
  const names = (Editor) => {
    const ed = new Editor();
    ed.setConfig({ type: "custom:pool-mini-card" });
    ed.hass = makeHass();
    return ed.children[0].schema.flatMap((f) => (f.type === "grid" ? f.schema.map((s) => s.name) : [f.name]));
  };
  const full = names(pc.PoolCardEditor);
  const mini = names(pc.PoolMiniCardEditor);
  for (const name of full) assert.ok(mini.includes(name), name);
  for (const name of ["collapsed", "show_advice", "show_filtration", "show_equipment", "ranges", "filtration_hours", "zoom"]) assert.ok(mini.includes(name), name);
  assert.ok(!full.includes("zoom"));
});

test("an unrelated state change does not rebuild the card", () => {
  const hass = makeHass();
  const card = newCard(poolConfig, hass);
  let renders = 0;
  const render = card._render.bind(card);
  card._render = () => {
    renders++;
    return render();
  };
  card.hass = { ...hass, states: { ...hass.states, "light.elsewhere": { entity_id: "light.elsewhere", state: "on", attributes: {} } } };
  assert.equal(renders, 0);
  card.hass = { ...hass, states: { ...hass.states, "sensor.piscine_ph": { ...hass.states["sensor.piscine_ph"], state: "7.4" } } };
  assert.equal(renders, 1);
});

test("illustrated header: the pool on its lawn, the coping strip, night by the sun or the option, classic when off", () => {
  const h = html(newCard());
  assert.match(h, /<div class="banner">/);
  assert.match(h, /class="ground g-coping"/);
  assert.match(h, /\.banner \{ position: relative; height: 90px;/);
  // The scene moved into the banner: drawn once, not beside the big value.
  assert.equal(h.match(/class="scene /g).length, 1);
  assert.match(h, /<div class="hero"><div class="info">/);
  const sunDown = makeHass({ "sun.sun": { entity_id: "sun.sun", state: "below_horizon", attributes: {} } });
  // auto follows the theme alone: a light theme after sunset keeps the day picture.
  assert.match(html(newCard(poolConfig, sunDown)), /<div class="banner">/);
  assert.match(html(newCard({ ...poolConfig, illustration_theme: "night" }, sunDown)), /<div class="banner night">/);
  assert.match(html(newCard({ ...poolConfig, illustration_theme: "night" })), /<div class="banner night">/);
  // The dark theme gives the night picture, even while the sun is up; a light theme keeps the day.
  const sunUp = { "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: {} } };
  assert.match(html(newCard(poolConfig, makeHass(sunUp, { themes: { darkMode: true } }))), /<div class="banner night">/);
  assert.match(html(newCard(poolConfig, makeHass(sunUp, { themes: { darkMode: false } }))), /<div class="banner">/);
  assert.match(html(newCard({ ...poolConfig, illustration_theme: "day" }, makeHass(sunUp, { themes: { darkMode: true } }))), /<div class="banner">/);
  assert.match(html(newCard({ ...poolConfig, illustration_theme: "night" }, makeHass(sunUp, { themes: { darkMode: false } }))), /<div class="banner night">/);
  const classic = html(newCard({ ...poolConfig, illustration: false }));
  assert.doesNotMatch(classic, /class="banner/);
  assert.match(classic, /<div class="header">/);
  assert.match(classic, /<div class="hero"><div class="scene /);
  // The mini card has the same 90 px banner, its filtration state as the subtitle.
  const mini = html(newCard(poolConfig, makeHass(), pc.PoolMiniCard));
  assert.match(mini, /<div class="banner">/);
  assert.match(mini, /class="sub">Filtering · /);
});

test("the header icon's colour follows the state, and each card has its own SVG ids", () => {
  const ok = { "sensor.piscine_ph": { state: "7.4" } };
  const still = { ...ok, "switch.pompe_piscine": { state: "off" }, "climate.pac_piscine": { state: "off", attributes: { hvac_action: "off" } } };
  assert.match(html(newCard(poolConfig, makeHass(still))), /<div class="type-icon idle">/);
  assert.match(html(newCard(poolConfig, makeHass(ok))), /<div class="type-icon active">/);
  assert.match(html(newCard()), /<div class="type-icon warn">/);
  assert.match(html(newCard({ ...poolConfig, collapsed: [] }, makeHass(problems))), /<div class="type-icon crit">/);
  const a = html(newCard());
  const b = html(newCard());
  const id = (h) => /id="pc-water(-\d+)"/.exec(h)[1];
  assert.notEqual(id(a), id(b));
  assert.match(a, new RegExp(`id="pc-lawn${id(a)}"`));
});

test("the pool robot: a vacuum or a plug named like one is its role, the robot of its own is found, false removes it", () => {
  const hass = makeHass();
  assert.equal(pc.roleOf("vacuum.robot_piscine", hass), "robot");
  assert.equal(pc.roleOf("switch.pool_cleaner", { states: { "switch.pool_cleaner": { attributes: { friendly_name: "Pool cleaner" } } }, entities: {} }), "robot");
  // Hidden in the mock (the other captures keep no robot): found once shown.
  assert.equal(pc.poolRobot(hass), undefined);
  const shown = makeHass({}, { entities: { ...entities, "vacuum.robot_piscine": { ...entities["vacuum.robot_piscine"], hidden: false } } });
  assert.equal(pc.poolRobot(shown), "vacuum.robot_piscine");
  assert.equal(pc.setupOf(shown, poolConfig).roles.robot, "vacuum.robot_piscine");
  assert.equal(pc.setupOf(shown, { ...poolConfig, robot: false }).roles.robot, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(pc.robotParts(hass, "vacuum.robot_piscine"))), {
    left: "sensor.robot_piscine_temps_restant",
    total: "sensor.robot_piscine_duree_cycle",
    mode: "select.robot_piscine_mode",
    filter: "binary_sensor.robot_piscine_filtre",
  });
});

test("the robot's section: ring, mode, time left, filter, and its buttons call the vacuum", () => {
  const card = newCard({ ...poolConfig, robot: "vacuum.robot_piscine" });
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /class="robot on"/);
  assert.match(html, /class="robot-row on"/);
  assert.match(html, /1 hr 12 min left/);
  assert.match(html, /Filter OK/);
  assert.match(html, /data-action="robot_mode"[^>]*data-option="floor_only"/);
  click(card, { action: "robot_cmd", cmd: "pause", entity: "vacuum.robot_piscine" });
  click(card, { action: "robot", entity: "vacuum.robot_piscine" });
  click(card, { action: "robot_mode", entity: "select.robot_piscine_mode", option: "water_line" });
  assert.deepEqual(JSON.parse(JSON.stringify(card._hass.calls)), [
    ["vacuum", "pause", { entity_id: "vacuum.robot_piscine" }],
    ["vacuum", "return_to_base", { entity_id: "vacuum.robot_piscine" }],
    ["select", "select_option", { entity_id: "select.robot_piscine_mode", option: "water_line" }],
  ]);
  assert.doesNotMatch(newCard({ ...poolConfig, robot: "vacuum.robot_piscine", show_robot: false }).shadowRoot.innerHTML, /class="robot-row/);
});

test("the mini card shows the robot cleaning and its round button", () => {
  const html = newCard({ ...poolConfig, robot: "vacuum.robot_piscine" }, makeHass(), pc.PoolMiniCard).shadowRoot.innerHTML;
  assert.match(html, /Robot · Cleaning · 1 hr 12 min left/);
  assert.match(html, /class="btn round on" data-action="robot" data-entity="vacuum.robot_piscine"/);
  assert.doesNotMatch(newCard({ ...poolConfig, robot: "vacuum.robot_piscine", show_robot: false }, makeHass(), pc.PoolMiniCard).shadowRoot.innerHTML, /data-action="robot"/);
});

test("a sauna is found by its device's name or maker, its entities by kind and name", () => {
  const hass = makeHass();
  const sauna = pc.saunaSetupOf(hass, saunaConfig);
  assert.deepEqual(plain(sauna.roles), {
    heater: "climate.sauna",
    humidity: "sensor.sauna_humidite",
    door: "binary_sensor.sauna_porte",
    ready_time: "sensor.sauna_pret_dans",
    session: "sensor.sauna_seance",
  });
  // A pool or a spa is not a sauna, and a sauna is never the pool found when no device is set.
  assert.equal(pc.saunaSetupOf(hass, poolConfig), null);
  assert.equal(pc.saunaSetupOf(hass, spaConfig), null);
  assert.equal(pc.saunaSetupOf(hass, { ...saunaConfig, kind: "pool" }), null);
  assert.notEqual(pc.autoDevice(hass), "sauna");
  assert.equal(pc.kindOf({ kind: "sauna" }, "Pool"), "sauna");
  // `kind: sauna` with a heater on a smart plug and its own sensor.
  const plug = pc.saunaSetupOf(hass, { kind: "sauna", heater: "switch.pompe_piscine", temperature: "sensor.temperature_exterieure" });
  assert.deepEqual(plain(plug.roles), { heater: "switch.pompe_piscine", temperature: "sensor.temperature_exterieure" });
});

test("a heating sauna: time to temperature, target buttons, steam and glowing stones in the scene", () => {
  const card = newCard(saunaConfig);
  const h = html(card);
  assert.match(h, /class="banner sauna/);
  assert.match(h, /Heating/);
  assert.match(h, /Ready in 18 min/);
  assert.match(h, /class="val">64<small>°C/);
  assert.match(h, /Humidity <b>12 %<\/b>/);
  assert.match(h, /class="steam"/);
  assert.match(h, /class="embers"/);
  assert.match(h, /data-action="temp_up" data-entity="climate.sauna"/);
  assert.match(h, /data-action="heat_pump" data-entity="climate.sauna"[^>]*aria-pressed="true"/);
  assert.doesNotMatch(h, /Door open|class="advice"/);
  click(card, { action: "temp_up", entity: "climate.sauna" });
  click(card, { action: "heat_pump", entity: "climate.sauna" });
  assert.match(html(card), /Target <b>86 °C<\/b>/);
  card.disconnectedCallback();
  assert.deepEqual(plain(card.hass.calls), [
    ["climate", "set_hvac_mode", { entity_id: "climate.sauna", hvac_mode: "off" }],
    ["climate", "set_temperature", { entity_id: "climate.sauna", temperature: 86 }],
  ]);
});

test("a sauna at temperature is ready, its session's time left under the title; the door open while it heats is an alert", () => {
  const mini = html(newCard(saunaConfig, makeHass(saunaReady), pc.PoolMiniCard));
  assert.match(mini, /Ready/);
  assert.match(mini, /Session · 42 min left/);
  assert.doesNotMatch(mini, /class="steam"/);
  assert.match(mini, /class="btn round on" data-action="heat_pump"/);
  const door = html(newCard(saunaConfig, makeHass(saunaDoor)));
  assert.match(door, /chip crit/);
  assert.match(door, /The door is open while the sauna heats/);
  // Off: no fire, no glow.
  const off = html(newCard(saunaConfig, makeHass({ "climate.sauna": { state: "off", attributes: { ...states["climate.sauna"].attributes, hvac_action: "off" } } })));
  assert.match(off, /chip idle/);
  assert.doesNotMatch(off, /class="flame"|class="glow"/);
});

test("a sauna heater on a switch: target from the options, a toggle button", () => {
  const card = newCard({ kind: "sauna", title: "Sauna", heater: "switch.pompe_piscine", temperature: "sensor.temperature_exterieure", target_temperature: 80 });
  const h = html(card);
  assert.match(h, /Heating to 80 °C/);
  assert.match(h, /data-action="toggle" data-entity="switch.pompe_piscine"/);
  assert.doesNotMatch(h, /data-action="temp_up"/);
});

test("a session timer counts down to its end", () => {
  const now = Date.parse("2026-07-14T15:00:00Z");
  assert.equal(pc.sessionHours({ entity_id: "timer.sauna", state: "active", attributes: { finishes_at: "2026-07-14T15:30:00Z" } }, now), 0.5);
  assert.equal(pc.sessionHours({ entity_id: "timer.sauna", state: "paused", attributes: { remaining: "0:15:00" } }, now), 0.25);
  assert.equal(pc.sessionHours({ entity_id: "timer.sauna", state: "idle", attributes: {} }, now), null);
});

test("the robot's parts follow a new entity registry (the per-device index is rebuilt with it)", () => {
  const hass = makeHass();
  const before = JSON.parse(JSON.stringify(pc.robotParts(hass, "vacuum.robot_piscine")));
  assert.ok(before.mode);
  // The mode select moved to another device: no longer one of the robot's parts.
  const moved = { ...hass, entities: { ...hass.entities, [before.mode]: { ...hass.entities[before.mode], device_id: "other" } } };
  assert.equal(pc.robotParts(moved, "vacuum.robot_piscine").mode, undefined);
  assert.equal(pc.robotParts(hass, "vacuum.robot_piscine").mode, before.mode);
});

test("the pool robot of its own is looked up again only when the registry or the number of entities changes", () => {
  const ents = {};
  const base = { "sensor.water": { state: "27", attributes: {} } };
  assert.equal(pc.poolRobot({ entities: ents, states: base }), undefined);
  // A vacuum outside the registry: the count changes, it is found.
  let reads = 0;
  const robot = { state: "docked", get attributes() { reads++; return { friendly_name: "Pool robot" }; } };
  const added = { ...base, "vacuum.r1": robot };
  assert.equal(pc.poolRobot({ entities: ents, states: added }), "vacuum.r1");
  const before = reads;
  // A state change only (new states object, same entities): no new scan.
  assert.equal(pc.poolRobot({ entities: ents, states: { ...added, "sensor.water": { state: "28", attributes: {} } } }), "vacuum.r1");
  assert.equal(reads, before);
  // The robot removed: found missing at once.
  assert.equal(pc.poolRobot({ entities: ents, states: { ...base, "sensor.other": { state: "1", attributes: {} } } }), undefined);
  const ids = pc.stateIds(base);
  assert.equal(pc.stateIds(base), ids);
});

test("issue #43: a picture of its own is used only without the illustrated banner, next to the big value", () => {
  const cfg = { ...spaConfig, image: "/local/hot-tub.png" };
  // With the banner: ignored, the banner keeps its drawn scene and the body has no scene.
  const banner = html(newCard(cfg));
  assert.match(banner, /class="coping"/);
  assert.doesNotMatch(banner, /class="custom-image"/);
  assert.doesNotMatch(banner, /<div class="hero"><div class="scene/);
  // Classic header: the picture in place of the scene, next to the big value.
  const classic = html(newCard({ ...cfg, illustration: false }));
  const hero = classic.slice(classic.indexOf('<div class="hero">'));
  assert.match(hero, /^<div class="hero"><div class="scene clickable[^"]* custom[ "]/);
  assert.match(hero, /<image class="custom-image" href="\/local\/hot-tub.png"[^>]*preserveAspectRatio="xMidYMax meet"/);
  assert.doesNotMatch(classic, /class="coping"/);
  // The compact mini card keeps its small drawn scene; its detail view shows the picture without the banner only.
  const mini = newCard({ ...cfg, illustration: false }, makeHass(), pc.PoolMiniCard);
  assert.doesNotMatch(html(mini), /class="custom-image"/);
  click(mini, { action: "zoom" });
  assert.match(html(mini), /class="custom-image"/);
  const miniBanner = newCard(cfg, makeHass(), pc.PoolMiniCard);
  click(miniBanner, { action: "zoom" });
  assert.doesNotMatch(html(miniBanner), /class="custom-image"/);
  // A quote in the path cannot break out of the attribute.
  assert.match(html(newCard({ ...spaConfig, illustration: false, image: '/local/a"b.png' })), /href="\/local\/a&quot;b.png"/);
  assert.doesNotMatch(html(newCard({ ...spaConfig, illustration: false })), /class="custom-image"/);
});

test("issue #43: the controller's pH and ORP setpoints are shown under their gauges, beside the ideal range", () => {
  const out = html(newCard(hotTubConfig));
  assert.match(out, /Ideal 700–850 mV<\/span><span class="g-target">Target 820 mV<\/span>/);
  assert.match(out, /<span class="g-target">Target 7.2<\/span>/);
  assert.equal((out.match(/class="g-set"/g) || []).length, 2);
  assert.match(out, /aria-label="ORP \(redox\) 832 mV, Ideal 700–850 mV, Target 820 mV"/);
  // Unavailable setpoint: no target.
  const off = html(newCard(hotTubConfig, makeHass({ "number.bayrol_consigne_redox": { state: "unavailable" } })));
  assert.doesNotMatch(off, /Target 820 mV/);
  assert.match(off, /Target 7.2/);
  assert.doesNotMatch(html(newCard(poolConfig)), /class="g-target"|class="g-set"/);
});

test("issue #43: the controller's details are a named section, folded by default, its entities read only", () => {
  const folded = newCard({ ...hotTubConfig, collapsed: undefined });
  let out = html(folded);
  assert.match(out, /data-section="controller" aria-expanded="false"[^>]*>.*<span>Bayrol controller<\/span>/);
  assert.doesNotMatch(out, /Filtration input/);
  click(folded, { action: "toggle_section", section: "controller" });
  out = html(folded);
  assert.match(out, /data-section="controller" aria-expanded="true"/);
  assert.match(out, /data-entity="binary_sensor.bayrol_connexion"[^>]*><span class="k">.*<span>Connection<\/span><\/span><span class="chip ok">/);
  assert.match(out, /<span>pH-minus dosing<\/span><\/span><span class="v">12 %<\/span>/);
  // No command in the section: a click opens the more-info dialog.
  click(folded, { entity: "sensor.bayrol_dosage_ph" });
  assert.equal(folded.events.at(-1).detail.entityId, "sensor.bayrol_dosage_ph");
  // A lost connection is red; the default title; a plain entity id with its friendly name.
  const lost = html(newCard({ ...hotTubConfig, controller_name: undefined, controller_entities: ["binary_sensor.bayrol_connexion"] }, makeHass({ "binary_sensor.bayrol_connexion": { state: "off" } })));
  assert.match(lost, /<span>Controller<\/span>/);
  assert.match(lost, /<span>Controller Connection<\/span><\/span><span class="chip crit">/);
  assert.doesNotMatch(html(newCard(poolConfig)), /data-section="controller"/);
});

test("issue #43: extra controls are buttons like the others: toggled, or pressed for a button", () => {
  const card = newCard(hotTubConfig);
  const out = html(card);
  for (const name of ["Jets 1", "Jets 2", "Blower", "Exterior light"]) assert.match(out, new RegExp(`<span>${name}</span></button>`));
  assert.match(out, /class="btn on" data-action="toggle" data-entity="switch.jacuzzi_jets_1"/);
  assert.match(out, /class="btn" data-action="toggle" data-entity="switch.jacuzzi_jets_2"/);
  click(card, { action: "toggle", entity: "switch.jacuzzi_jets_2" });
  assert.deepEqual(plain(card._hass.calls.at(-1)), ["switch", "turn_on", { entity_id: "switch.jacuzzi_jets_2" }]);
  click(card, { action: "toggle", entity: "light.jacuzzi_exterieur" });
  assert.deepEqual(plain(card._hass.calls.at(-1)), ["light", "turn_on", { entity_id: "light.jacuzzi_exterieur" }]);
  // An icon of Home Assistant, and a button pressed.
  const hass = makeHass({}, {});
  hass.states["button.jacuzzi_purge"] = { entity_id: "button.jacuzzi_purge", state: "2026-07-14T08:00:00Z", attributes: { friendly_name: "Purge" } };
  const b = newCard({ ...hotTubConfig, extra_controls: [{ entity: "button.jacuzzi_purge", icon: "mdi:air-filter" }] }, hass);
  assert.match(html(b), /data-action="press" data-entity="button.jacuzzi_purge"[^>]*><ha-icon class="icon" icon="mdi:air-filter"><\/ha-icon><span>Purge<\/span>/);
  click(b, { action: "press", entity: "button.jacuzzi_purge" });
  assert.deepEqual(plain(hass.calls.at(-1)), ["button", "press", { entity_id: "button.jacuzzi_purge" }]);
  // The mini card keeps its round buttons; its detail view shows the extra controls.
  const mini = newCard(hotTubConfig, makeHass(), pc.PoolMiniCard);
  assert.doesNotMatch(html(mini), /Jets 1/);
  click(mini, { action: "zoom" });
  assert.match(html(mini), /Jets 1/);
});

test("issue #43: a change of a listed entity redraws the card, and the editors offer the simple options", () => {
  const card = newCard(hotTubConfig);
  const hass = makeHass({ "switch.jacuzzi_jets_2": { state: "on" } });
  card.hass = hass;
  assert.match(html(card), /class="btn on" data-action="toggle" data-entity="switch.jacuzzi_jets_2"/);
  for (const Editor of [pc.PoolCardEditor, pc.PoolMiniCardEditor]) {
    const names = JSON.stringify(new Editor()._schema.call({ _hass: makeHass(), _config: {}, constructor: Editor }));
    for (const n of ["image", "controller_name", "ph_setpoint", "orp_setpoint"]) assert.match(names, new RegExp(`"name":"${n}"`));
    assert.doesNotMatch(names, /controller_entities|extra_controls/);
  }
});

test("charter: no filled button — an outline on a see-through face, at rest and active, on every card and in the popup", () => {
  const cards = [newCard(hotTubConfig), newCard(hotTubConfig, makeHass(), pc.PoolMiniCard), newCard(poolConfig)];
  const popup = newCard(poolConfig);
  click(popup, { action: "pump", entity: "switch.pompe_piscine" });
  assert.match(html(popup), /data-action="confirm_cancel"/);
  cards.push(popup);
  for (const card of cards) {
    const css = html(card).match(/<style>([\s\S]*?)<\/style>/)[1];
    // Every rule that styles a button (outside of hover) leaves its face see-through.
    for (const [, sel, body] of css.matchAll(/([^{}]*\.btn[^{}]*)\{([^}]*)\}/g)) {
      if (/:hover/.test(sel)) continue;
      const bg = body.match(/background(?:-color)?:\s*([^;]+)/);
      if (bg) assert.equal(bg[1].trim(), "transparent", `${sel.trim()} is filled: ${bg[1]}`);
    }
    const btn = css.match(/\.btn \{([^}]*)\}/)[1];
    assert.match(btn, /border: 1px solid color-mix\(in srgb, var\(--primary-text-color, #212121\) 18%, transparent\)/);
    assert.match(css, /\.btn\.on \{ border-color: color-mix\(in srgb, var\(--pc-accent\) 60%, transparent\); color: color-mix\(in srgb, var\(--pc-accent\) 40%/);
  }
});

test("visual editor: schema, labels and helpers set again once the language's translations are in", () => {
  // Until its file has loaded, a language reads the English texts (scripts/i18n-split.mjs).
  const fr = { ...pc.STRINGS.fr };
  for (const k of Object.keys(fr)) pc.STRINGS.fr[k] = pc.STRINGS.en[k];
  try {
    const ed = new pc.PoolCardEditor();
    const config = { type: "custom:pool-card", language: "fr" };
    ed.setConfig(config);
    ed.hass = makeHass();
    const form = ed.children[0];
    const [schema, label, helper] = [form.schema, form.computeLabel, form.computeHelper];
    assert.equal(label({ name: "image" }), pc.STRINGS.en.image);
    assert.equal(helper({ name: "image" }), pc.STRINGS.en.image_helper);
    Object.assign(pc.STRINGS.fr, fr);
    // The redraw the translations loader asks for once the file is in.
    ed.setConfig(config);
    assert.notEqual(form.schema, schema);
    assert.notEqual(form.computeLabel, label);
    assert.ok(JSON.stringify(form.schema).includes(JSON.stringify(fr.lang_auto)));
    assert.equal(form.computeLabel({ name: "controller_name" }), fr.controller_name);
    assert.equal(form.computeHelper({ name: "image" }), fr.image_helper);
    // Nothing changed: the schema is not set again.
    const kept = form.schema;
    ed.setConfig(config);
    assert.equal(form.schema, kept);
  } finally {
    Object.assign(pc.STRINGS.fr, fr);
  }
});

test("spa heating: when it is at temperature, the heat-up and a bath in kWh and in money", () => {
  const card = newCard({ ...spaConfig, volume: 1500, price: 0.25, collapsed: [] }, makeHass(spaHeating));
  const s = card._spaHeatModel(card._m);
  // 3 kW into 1500 L: 1.72 °C an hour; 3.5 °C to go.
  assert.equal(Math.round(s.readyIn * 60), 122);
  assert.equal(Math.round(s.heatUp * 100) / 100, 6.1, "1500 L × 3.5 °C / 860");
  assert.equal(Math.round(s.bath * 100) / 100, 1.74, "1 °C reheated");
  const h = html(card);
  assert.match(h, /Heating &amp; bath/);
  assert.match(h, /Ready in 2 hr 2 min/);
  assert.match(h, /6\.1 kWh · €1\.53/);
  assert.match(h, /1\.7 kWh · €0\.44/);
  assert.match(h, /34\.5 °C → 38\.0 °C/);
});

test("spa heating: at temperature, a heat pump's COP, a known rate, hidden for a pool or with show_spa_heat false", () => {
  const ready = newCard({ ...spaConfig, collapsed: [], heating_rate: 2, cop: 3 }, makeHass({ "sensor.spa_temperature": { state: "37.9" } }));
  const s = ready._spaHeatModel(ready._m);
  assert.equal(s.ready, true);
  assert.equal(Math.round(s.bath * 1000) / 1000, Math.round((1200 / 860 / 3) * 1000) / 1000);
  assert.match(html(ready), /tile ok"[\s\S]*?At temperature/);
  const slow = newCard({ ...spaConfig, heating_rate: 1 }, makeHass(spaHeating));
  assert.equal(slow._spaHeatModel(slow._m).readyIn, 3.5);
  assert.doesNotMatch(html(newCard({ ...spaConfig, show_spa_heat: false }, makeHass(spaHeating))), /Heating &amp; bath/);
  assert.doesNotMatch(html(newCard(poolConfig)), /Heating &amp; bath/);
});

test("spa heating: no section for a heater without a target", () => {
  const card = newCard({ ...spaConfig, collapsed: [] }, makeHass({ "climate.spa_chauffage": { state: "heat", attributes: { hvac_modes: ["off", "heat"], hvac_action: "heating" } } }));
  assert.equal(card._spaHeatModel(card._m), null);
  assert.doesNotMatch(html(card), /Heating &amp; bath/);
});

// --- Issue #52: availability of a spa under an external heating controller ---
// SmartTub's thermostat as Home Assistant builds it: always `heat`, hvac_action "heating" / "idle" from the heater's
// ON / OFF and no hvac_action for anything else.
const min = 60000;
const iso = (ms) => new Date(Date.now() + ms).toISOString();
const smartTub = (hvac_action, current_temperature = 36) => ({
  "sensor.jacuzzi_temperature": { state: String(current_temperature) },
  "climate.jacuzzi": { state: "heat", attributes: { hvac_modes: ["heat"], ...(hvac_action ? { hvac_action } : {}), current_temperature, temperature: 38.5, preset_mode: "none", min_temp: 18.5, max_temp: 40 } },
});
const fresh = { "sensor.regulation_maj": { state: iso(-min) }, "sensor.regulation_pret_a": { state: iso(150 * min + 20000) } };
const section = (card, key) => html(card).split(`data-section="${key}"`)[1]?.split('data-section="')[0] ?? "";
const avCard = (availability, overrides = {}, hass = makeHass({ ...smartTub("heating"), ...fresh, ...overrides })) => newCard({ ...availabilityConfig, availability }, hass);

test("issue #52: no availability section, and the heating section unchanged, without the option", () => {
  const out = html(newCard({ ...hotTubConfig, collapsed: [] }, makeHass(smartTub("heating"))));
  assert.doesNotMatch(out, /data-section="availability"|estimate/);
  assert.match(out, /<span>Ready<\/span>/);
  assert.equal(newCard({ ...spaConfig, kind: "pool", availability: true })._availModel({ kind: "pool", roles: {} }), null, "a spa only");
});

test("issue #52: the heating state of a SmartTub thermostat comes from its hvac_action, never from its mode", () => {
  const key = (o) => {
    const c = avCard(true, o);
    return c._availModel(c._m).key;
  };
  assert.equal(key(smartTub("heating")), "heating");
  assert.equal(key(smartTub("idle", 36)), "waiting");
  assert.equal(key(smartTub("idle", 38.5)), "holding");
  assert.equal(key(smartTub(null)), "unknown", "heat mode without an action is not heating");
  assert.equal(key({ "climate.jacuzzi": { state: "unavailable", attributes: {} } }), "unavailable");
  // Nothing mapped: no reason, no ready time.
  const s = section(avCard(true, smartTub("idle")), "availability");
  assert.match(s, /Waiting/);
  assert.doesNotMatch(s, /Reason|Resumes when|Next availability|Last update/);
});

test("issue #52: a suspended controller: reason, resume conditions, its ready time, and no estimate of the card", () => {
  const card = avCard(availabilityConfig.availability, spaSuspended);
  const s = section(card, "availability");
  assert.match(s, /Suspended/);
  assert.match(s, /<span>Reason<\/span><\/span><span class="v">Peak tariff until 17:00<\/span>/);
  assert.match(s, /Resumes when[\s\S]*<span>Off-peak tariff<\/span>[\s\S]*>Off<[\s\S]*<span>Available power<\/span><\/span><span class="v">1.2 kW/);
  assert.match(s, /Next availability[\s\S]* · 2 hr 30 min<\/div><div class="s">Given by the controller/);
  assert.match(s, /not a guarantee/);
  assert.match(section(card, "spa_heat"), /Ready \(card estimate\)<\/span><\/div><div class="v">No estimate<\/div><div class="s">Suspended/);
  // Read only: no command in the section.
  assert.doesNotMatch(s, /<button/);
});

test("issue #52: the card's estimate follows the controller: given while heating, from the start of the heating while waiting", () => {
  const states = { boost: "heating", eco_wait: "waiting" };
  const heat = (state, extra = {}) => section(avCard({ state: "sensor.regulation_etat", states, ...extra }, { "sensor.regulation_etat": { state } }), "spa_heat");
  assert.match(heat("boost"), /card estimate\)<\/span><\/div><div class="v">Ready in/);
  assert.match(heat("Eco wait"), /card estimate\)[\s\S]*?Once heating starts/);
  for (const [state, label] of [["unknown", "Unknown"], ["unavailable", "Unavailable"], ["locked_out", "Locked out"], ["holding", "Holding temperature"]]) assert.match(heat(state), new RegExp(`No estimate</div><div class="s">${label}`), state);
  // A relay that is off only says that the spa does not heat.
  const relay = avCard({ state: "switch.jacuzzi_jets_2" });
  assert.equal(relay._availModel(relay._m).key, "waiting");
});

test("issue #52: stale only from a timestamp of the controller past the threshold, never from an unchanged state", () => {
  const cfg = availabilityConfig.availability;
  const old = { "sensor.regulation_maj": { state: iso(-20 * min) }, "sensor.regulation_etat": { state: "heating", attributes: {} } };
  const card = avCard(cfg, old);
  assert.match(section(card, "availability"), /Out-of-date data<\/div><div class="s">Last known: Heating/);
  assert.doesNotMatch(section(card, "availability"), /2 hr 30 min/);
  assert.match(section(card, "spa_heat"), /No estimate<\/div><div class="s">Out-of-date data/);
  // last_changed of the mocks is months old: not stale without the threshold or the timestamp.
  for (const c of [{ ...cfg, stale_after: undefined }, { ...cfg, updated: undefined }]) assert.doesNotMatch(html(avCard(c, old)), /Out-of-date/);
  assert.match(section(avCard(cfg, { "sensor.regulation_maj": { state: "unknown" } }), "availability"), /Last update<\/span><\/span><span class="chip idle">[\s\S]*?Unknown/);
});

test("issue #52: a forecast whose age cannot be checked is not shown, nor the attribute of an unknown entity", () => {
  const cfg = availabilityConfig.availability;
  const next = (c, over) => section(avCard(c, over), "availability");
  for (const state of ["unknown", "unavailable", "yesterday"]) {
    const s = next(cfg, { "sensor.regulation_maj": { state } });
    assert.match(s, /Next availability[\s\S]*?Unknown<\/div><div class="s">Data of unknown age/, state);
    assert.doesNotMatch(s, /2 hr 30 min/, state);
  }
  // Nothing asked about the age: shown as before.
  assert.match(next({ ...cfg, stale_after: undefined }, { "sensor.regulation_maj": { state: "unknown" } }), /2 hr 30 min/);
  const attribute = { ready_time: { entity: "sensor.regulation_etat", attribute: "ready" } };
  const at = (state) => next(attribute, { "sensor.regulation_etat": { state, attributes: { ready: iso(150 * min + 20000) } } });
  assert.match(at("waiting"), /2 hr 30 min/);
  assert.doesNotMatch(at("unknown"), /2 hr 30 min/);
  assert.doesNotMatch(at("unavailable"), /2 hr 30 min/);
});

test("issue #52: holding far from the target: the controller's word, with both temperatures", () => {
  const holding = (water) => section(avCard({ state: "sensor.regulation_etat" }, { ...smartTub("idle", water), "sensor.regulation_etat": { state: "holding", attributes: {} } }), "availability");
  assert.match(holding(36), /Holding temperature<\/div><div class="s">36[^/]*\/ 38\.5|Holding temperature<\/div><div class="s">36[^/]*\/ 39/);
  assert.doesNotMatch(holding(38), /Holding temperature<\/div><div class="s">/);
});

test("issue #52: the controller's ready time: a timestamp, a duration with its unit, a helper, unknown, past", () => {
  const read = (state, attributes = {}, map = {}) => {
    const m = { entity: "sensor.x", ...map };
    return plain(pc.readTime(pc.readMapping({ states: { [m.entity]: { entity_id: m.entity, state, attributes } } }, m), m));
  };
  assert.deepEqual(read("2026-12-25T18:00:00+00:00"), { at: Date.UTC(2026, 11, 25, 18) });
  assert.deepEqual(read("90", { unit_of_measurement: "min" }), { hours: 1.5 });
  assert.deepEqual(read("0", { unit_of_measurement: "min" }), { hours: 0 });
  assert.equal(read("90"), null, "a number without a unit is not guessed");
  assert.deepEqual(read("on", { eta: 45 }, { attribute: "eta", unit: "min" }), { hours: 0.75 });
  assert.deepEqual(read("2026-12-25 18:00:00", { has_date: true, has_time: true, timestamp: 1000 }, { entity: "input_datetime.x" }), { at: 1000000 });
  assert.deepEqual(read("18:00:00", { has_date: false, has_time: true, timestamp: 64800 }, { entity: "input_datetime.x" }), { text: "18:00" });
  // Without an offset: Home Assistant's time zone, summer time included, whatever the browser's.
  const zoned = (value) => {
    const m = { entity: "sensor.x", attribute: "eta" };
    return pc.readTime(pc.readMapping({ states: { "sensor.x": { entity_id: "sensor.x", state: "on", attributes: { eta: value } } } }, m), m, "Asia/Tokyo").at;
  };
  assert.equal(zoned("2026-12-25 18:00:00"), Date.UTC(2026, 11, 25, 9));
  assert.equal(zoned("2026-12-25T18:00:00+01:00"), Date.UTC(2026, 11, 25, 17));
  assert.equal(pc.readTime({ status: "ok", value: "2026-07-01 18:00", s: {} }, { entity: "sensor.x" }, "Europe/Paris").at, Date.UTC(2026, 6, 1, 16));
  const tile = (state) => section(avCard({ ready_time: "sensor.regulation_pret_a" }, { "sensor.regulation_pret_a": { state } }), "availability");
  assert.match(tile("unknown"), /Unknown<\/div><div class="s">Not given by the controller/);
  assert.match(tile("unavailable"), /Unavailable<\/div><div class="s">Not given by the controller/);
  assert.match(tile(iso(-5 * min)), /This time has passed/);
  assert.match(section(avCard({ ready_time: "sensor.nowhere" }), "availability"), /Unavailable/);
});

test("issue #52: the shift of the controller's ready time since the suspension, from its history", async () => {
  const at = (m) => Date.now() + m * min;
  const now = { "sensor.regulation_etat": { state: "suspended", last_changed: new Date(at(-30)).toISOString() } };
  const history = {
    "sensor.regulation_etat": [{ s: "heating", lu: at(-600) / 1000 }, { s: "unavailable", lu: at(-60) / 1000 }, { s: "heating", lu: at(-58) / 1000 }],
    "sensor.regulation_pret_a": [{ s: iso(60 * min), lu: at(-600) / 1000 }, { s: iso(150 * min), lu: at(-30) / 1000 }],
  };
  const hass = makeHass({ ...smartTub("idle"), ...fresh, ...now });
  hass.callWS = async (msg) => (hass.ws.push(msg), history);
  const card = avCard(availabilityConfig.availability, {}, hass);
  assert.doesNotMatch(html(card), /Since it was suspended/);
  await tick();
  assert.match(section(card, "availability"), /Since it was suspended<\/span><\/span><span class="v">[^<]* → [^<]* \(\+1 hr 30 min\)/);
  const asked = hass.ws.filter((x) => x.entity_ids.includes("sensor.regulation_pret_a"));
  assert.equal(asked.length, 1);
  // Nothing to compare: no change of the suspension, or a forecast already past then.
  const susp = (s) => s === "suspended";
  assert.equal(pc.forecastBefore([{ s: "suspended", t: 1 }, { s: "unknown", t: 2 }, { s: "suspended", t: 3 }], [], susp), null);
  assert.equal(pc.forecastBefore([{ s: "heating", t: 1 }, { s: "suspended", t: 9e6 }], [{ s: new Date(5e6).toISOString(), t: 1 }], susp), null);
});

test("issue #52: texts of the controller are escaped, its entities redraw the card", () => {
  const cfg = availabilityConfig.availability;
  const o = { "sensor.regulation_etat": { state: "suspended", attributes: { reason: "<img src=x>" } } };
  const card = avCard(cfg, o);
  assert.match(html(card), /&lt;img src=x&gt;/);
  assert.doesNotMatch(html(card), /<img src=x>/);
  card.hass = makeHass({ ...smartTub("heating"), ...fresh, "sensor.regulation_etat": { state: "heating", attributes: { reason: "old" } } });
  assert.doesNotMatch(section(card, "availability"), /Reason|old/, "no reason once it heats");
});

test("controller details: a timestamp is shown as Home Assistant writes it, not its year", () => {
  const hass = makeHass({}, { formatEntityState: (s) => `formatted ${s.state}` });
  const out = html(newCard({ ...hotTubConfig, controller_entities: ["sensor.regulation_maj"], collapsed: [] }, hass));
  assert.match(out, /<span class="v">formatted 2026-/);
});

test("issue #59: the buttons in the order asked for, the card's and the extra ones together, two by two", () => {
  const entities = (out) => [...out.match(/<div class="controls[^"]*">([\s\S]*?)<\/div>/)[1].matchAll(/data-entity="([^"]+)"/g)].map((m) => m[1]);
  const usual = entities(html(newCard(hotTubConfig)));
  const order = ["light", "light.jacuzzi_exterieur", "switch.jacuzzi_jets_1", "nothing", 3, "light", "pump"];
  const out = html(newCard({ ...hotTubConfig, controls_order: order, controls_columns: "2" }));
  assert.match(out, /<div class="controls two">/);
  const shown = entities(out);
  assert.deepEqual(shown.slice(0, 4), ["light.jacuzzi_interieur", "light.jacuzzi_exterieur", "switch.jacuzzi_jets_1", "switch.jacuzzi_circulation"]);
  assert.deepEqual([...shown].sort(), [...usual].sort(), "none lost, none twice");
  assert.deepEqual(shown.slice(4), usual.filter((id) => !shown.slice(0, 4).includes(id)), "the others in their usual order");
  assert.match(html(newCard(hotTubConfig)), /<div class="controls">/);
  for (const controls_order of ["light", {}, null, []]) assert.deepEqual(entities(html(newCard({ ...hotTubConfig, controls_order }))), usual);
});

test("layout: compact — the water and the target on one line, no gauge repeating the water (#64)", () => {
  const body = (config, hass = makeHass()) => newCard({ ...poolConfig, ...config }, hass).shadowRoot.innerHTML.replace(/<style>[\s\S]*?<\/style>/g, "");
  const usual = body({});
  const out = body({ layout: "compact" });
  assert.doesNotMatch(usual, /class="pair"|gauges compact/);
  assert.match(out, /class="pair"><div class="big[\s\S]*?<div class="target"><div class="setpoint"><button[^>]*data-action="temp_down"[\s\S]*?data-action="temp_up"/);
  assert.match(out, /class="gauges compact"/);
  assert.match(out, /class="controls two"/);
  assert.doesNotMatch(body({ layout: "compact", controls_columns: "auto" }), /class="controls two"/);
  const gauges = (h) => h.match(/class="gauge /g).length;
  assert.equal(gauges(out), gauges(usual) - 1);
  // Read-only: the target alone; no heater: no target.
  const read = body({ layout: "compact", show_controls: false });
  assert.match(read, /class="target"><div class="setpoint"><span class="v">/);
  assert.doesNotMatch(body({ layout: "compact", heat_pump: "climate.none" }), /class="target"/);
});
