// Mock Home Assistant registries and states used to render the screenshots and by the tests: a pool measured by an
// iopool probe (device "Pool": water temperature, pH, ORP, filtration recommendation, and a filtration time sensor) with its
// equipment set in the card options (pump switch and speed select, heat pump, salt electrolyser, light, roller cover,
// salt and air temperature sensors), and a spa built with ESPHome (device "Garden spa": temperature, pH, free
// chlorine, TDS, pump, heater and light, all found from the device). Entity ids are in French on purpose (the card
// never relies on them); every name shown is English and neutral.
export const states = {};
export const entities = {};
export const devices = {};

const device = (id, name, model, platform) => (devices[id] = { id, name, model, name_by_user: null, identifiers: [[platform, id]] });
const entity = (entity_id, device_id, platform, state, attributes = {}, extra = {}) => {
  entities[entity_id] = { entity_id, device_id, platform, translation_key: null, ...extra };
  states[entity_id] = { entity_id, state: String(state), attributes, last_changed: "2026-07-14T08:00:00Z", last_updated: "2026-07-14T08:00:00Z" };
};

// Pool: iopool probe
device("pool", "Pool", "ECO", "iopool");
entity("sensor.piscine_temperature", "pool", "iopool", "27.4", { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Pool Temperature" }, { translation_key: "temperature" });
entity("sensor.piscine_ph", "pool", "iopool", "7.8", { device_class: "ph", friendly_name: "Pool pH" }, { translation_key: "ph" });
entity("sensor.piscine_orp", "pool", "iopool", "690", { unit_of_measurement: "mV", friendly_name: "Pool ORP" }, { translation_key: "orp" });
entity("sensor.piscine_recommandation", "pool", "iopool", "780", { unit_of_measurement: "min", friendly_name: "Pool Filtration recommendation" }, { original_name: "Filtration recommendation" });
entity("sensor.piscine_duree_filtration", "pool", "iopool", "315", { unit_of_measurement: "min", friendly_name: "Pool Elapsed filtration duration" }, { original_name: "Elapsed filtration duration" });
entity("sensor.piscine_mode", "pool", "iopool", "standard", { friendly_name: "Pool Mode" }, { translation_key: "mode" });
entity("binary_sensor.piscine_action", "pool", "iopool", "on", { friendly_name: "Pool Action required" }, { original_name: "Action required" });

// Pool equipment (other devices or helpers: set in the card options)
entity("sensor.temperature_exterieure", null, "met", "23.1", { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Outdoor temperature" });
entity("sensor.sel_piscine", null, "esphome", "3.6", { unit_of_measurement: "g/L", friendly_name: "Salt level" });
entity("switch.pompe_piscine", null, "shelly", "on", { friendly_name: "Filtration pump" });
entity("select.vitesse_pompe", null, "esphome", "Normal", { options: ["Eco", "Normal", "Boost"], friendly_name: "Pump speed" });
entity("climate.pac_piscine", null, "tuya", "heat", {
  hvac_modes: ["off", "heat", "cool"],
  hvac_action: "heating",
  current_temperature: 27.4,
  temperature: 28,
  target_temp_step: 0.5,
  min_temp: 15,
  max_temp: 40,
  friendly_name: "Heat pump",
});
entity("sensor.electrolyseur_production", null, "esphome", "60", { unit_of_measurement: "%", friendly_name: "Electrolyser production" });
entity("light.eclairage_piscine", null, "tuya", "off", { supported_color_modes: ["rgb"], friendly_name: "Pool light" });
entity("cover.volet_piscine", null, "somfy", "open", { current_position: 100, friendly_name: "Pool cover" });

// Spa: ESPHome
device("spa", "Garden spa", "ESP32 spa controller", "esphome");
entity("sensor.spa_temperature", "spa", "esphome", "37.5", { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Garden spa Water temperature" });
entity("sensor.spa_ph", "spa", "esphome", "7.3", { device_class: "ph", friendly_name: "Garden spa pH" });
entity("sensor.spa_chlore", "spa", "esphome", "3.4", { unit_of_measurement: "mg/L", friendly_name: "Garden spa Free chlorine" });
entity("sensor.spa_tds", "spa", "esphome", "1800", { unit_of_measurement: "ppm", friendly_name: "Garden spa TDS" });
entity("switch.spa_pompe", "spa", "esphome", "on", { friendly_name: "Garden spa Pump" });
entity("climate.spa_chauffage", "spa", "esphome", "heat", {
  hvac_modes: ["off", "heat"],
  hvac_action: "idle",
  current_temperature: 37.5,
  temperature: 38,
  target_temp_step: 0.5,
  friendly_name: "Garden spa Heater",
});
entity("light.spa_lumiere", "spa", "esphome", "off", { supported_color_modes: ["rgb"], friendly_name: "Garden spa Light" });
entity("sensor.spa_wifi", "spa", "esphome", "-61", { device_class: "signal_strength", unit_of_measurement: "dBm" }, { entity_category: "diagnostic" });

// Pool robot (MyDolphin Plus style, a device of its own): cleaning, 1 h 12 left of a 2 h cycle, its cleaning mode and
// filter basket. Hidden from discovery, so that the other captures stay as they are: the robot's captures set it.
device("robot", "Pool robot", "Dolphin", "mydolphin_plus");
entity("vacuum.robot_piscine", "robot", "mydolphin_plus", "cleaning", { friendly_name: "Pool robot", supported_features: 4 | 8 | 16 | 4096 | 8192 }, { hidden: true });
entity("sensor.robot_piscine_temps_restant", "robot", "mydolphin_plus", "72", { unit_of_measurement: "min", friendly_name: "Pool robot Time left" }, { original_name: "Time left" });
entity("sensor.robot_piscine_duree_cycle", "robot", "mydolphin_plus", "120", { unit_of_measurement: "min", friendly_name: "Pool robot Cycle time" }, { original_name: "Cycle time" });
entity("select.robot_piscine_mode", "robot", "mydolphin_plus", "regular", { options: ["regular", "fast_mode", "floor_only", "water_line"], friendly_name: "Pool robot Cleaning mode" }, { original_name: "Cleaning mode" });
entity("binary_sensor.robot_piscine_filtre", "robot", "mydolphin_plus", "off", { device_class: "problem", friendly_name: "Pool robot Filter status" }, { original_name: "Filter status" });

// Sauna (Huum style, a device of its own): heating to 85 °C, 64 °C now, ready in 18 min, its humidity, door and session.
// Never picked as the pool of a card (a sauna's device is skipped by the discovery): its captures set it.
devices.sauna = { id: "sauna", name: "Sauna", model: "Drop", manufacturer: "Huum", name_by_user: null, identifiers: [["huum", "sauna"]] };
entity("climate.sauna", "sauna", "huum", "heat", {
  hvac_modes: ["off", "heat"],
  hvac_action: "heating",
  current_temperature: 64,
  temperature: 85,
  target_temp_step: 1,
  min_temp: 40,
  max_temp: 110,
  friendly_name: "Sauna",
});
entity("sensor.sauna_humidite", "sauna", "huum", "12", { device_class: "humidity", unit_of_measurement: "%", friendly_name: "Sauna Humidity" });
entity("binary_sensor.sauna_porte", "sauna", "huum", "off", { device_class: "door", friendly_name: "Sauna Door" });
entity("sensor.sauna_pret_dans", "sauna", "huum", "18", { device_class: "duration", unit_of_measurement: "min", friendly_name: "Sauna Time to temperature" }, { original_name: "Time to temperature" });
entity("sensor.sauna_seance", "sauna", "huum", "0", { device_class: "duration", unit_of_measurement: "min", friendly_name: "Sauna Session time left" }, { original_name: "Session time left" });

// Hot tub (SmartTub style: temperature, heater, circulation, jets, blower and lights) with its water chemistry measured
// by a separate controller (Bayrol style: pH, ORP, their setpoints, connection, flow, filtration input and dosing).
// Helpers outside any device, so that the discovery of the other captures is unchanged: the hot tub's captures set them.
entity("sensor.jacuzzi_temperature", null, "smarttub", "38.5", { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Hot tub Water temperature" });
entity("climate.jacuzzi", null, "smarttub", "heat", { hvac_modes: ["heat"], hvac_action: "idle", current_temperature: 38.5, temperature: 38.5, target_temp_step: 0.5, min_temp: 26, max_temp: 40, friendly_name: "Hot tub" });
entity("switch.jacuzzi_circulation", null, "smarttub", "on", { friendly_name: "Hot tub Circulation pump" });
entity("sensor.jacuzzi_filtration", null, "smarttub", "150", { unit_of_measurement: "min", friendly_name: "Hot tub Filtration today" });
entity("switch.jacuzzi_jets_1", null, "smarttub", "on", { friendly_name: "Hot tub Jets 1" });
entity("switch.jacuzzi_jets_2", null, "smarttub", "off", { friendly_name: "Hot tub Jets 2" });
entity("switch.jacuzzi_soufflerie", null, "smarttub", "off", { friendly_name: "Hot tub Blower" });
entity("light.jacuzzi_interieur", null, "smarttub", "on", { supported_color_modes: ["rgb"], rgb_color: [80, 170, 255], friendly_name: "Hot tub Interior light" });
entity("light.jacuzzi_exterieur", null, "smarttub", "off", { friendly_name: "Hot tub Exterior light" });
entity("sensor.bayrol_ph", null, "bayrol", "7.3", { device_class: "ph", friendly_name: "Controller pH" });
entity("sensor.bayrol_redox", null, "bayrol", "832", { unit_of_measurement: "mV", friendly_name: "Controller ORP" });
entity("number.bayrol_consigne_ph", null, "bayrol", "7.2", { min: 6.5, max: 8, step: 0.1, friendly_name: "Controller pH setpoint" });
entity("number.bayrol_consigne_redox", null, "bayrol", "820", { min: 500, max: 900, step: 10, unit_of_measurement: "mV", friendly_name: "Controller ORP setpoint" });
entity("binary_sensor.bayrol_connexion", null, "bayrol", "on", { device_class: "connectivity", friendly_name: "Controller Connection" });
entity("binary_sensor.bayrol_debit", null, "bayrol", "on", { device_class: "running", friendly_name: "Controller Flow" });
entity("binary_sensor.bayrol_entree_filtration", null, "bayrol", "on", { device_class: "running", friendly_name: "Controller Filtration input" });
entity("sensor.bayrol_dosage_ph", null, "bayrol", "12", { unit_of_measurement: "%", friendly_name: "Controller pH-minus dosing" });
entity("sensor.bayrol_dosage_chlore", null, "bayrol", "35", { unit_of_measurement: "%", friendly_name: "Controller Chlorine dosing" });

// The external heating controller of the hot tub (template sensors): suspended until the off-peak tariff, ready at 19:30.
entity("sensor.regulation_etat", null, "template", "suspended", { reason: "Peak tariff until 17:00", friendly_name: "Heating controller State" });
entity("binary_sensor.regulation_heures_creuses", null, "template", "off", { friendly_name: "Heating controller Off-peak" });
entity("sensor.regulation_puissance", null, "template", "1.2", { device_class: "power", unit_of_measurement: "kW", friendly_name: "Heating controller Available power" });
entity("sensor.regulation_pret_a", null, "template", new Date(2026, 6, 14, 19, 30).toISOString(), { device_class: "timestamp", friendly_name: "Heating controller Ready at" });
entity("sensor.regulation_maj", null, "template", new Date(2026, 6, 14, 15, 28).toISOString(), { device_class: "timestamp", friendly_name: "Heating controller Last update" });

// The pool card of the screenshots: the iopool device, and its equipment set one by one.
export const poolConfig = {
  device: "Pool",
  air_temperature: "sensor.temperature_exterieure",
  salt: "sensor.sel_piscine",
  pump: "switch.pompe_piscine",
  pump_speed: "select.vitesse_pompe",
  heat_pump: "climate.pac_piscine",
  electrolyser: "sensor.electrolyseur_production",
  light: "light.eclairage_piscine",
  cover: "cover.volet_piscine",
};
export const spaConfig = { device: "Garden spa" };
export const saunaConfig = { device: "Sauna" };
// The hot tub of the screenshots, with the classic header: a picture of its own next to the big value (`image` is
// used only with `illustration: false`; a transparent drawing of a hot tub
// seen from the side, inlined), the controller's pH and ORP setpoints, its details unfolded and the extra controls.
const tub = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110">
<ellipse cx="80" cy="104" rx="70" ry="5" fill="#000" opacity=".18"/>
<path d="M14 40h132v56a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8z" fill="#8a5a36"/>
<path d="M14 40h132v8H14z" fill="#6d4427"/>
<g stroke="#6d4427" stroke-width="2">${Array.from({ length: 11 }, (_, i) => `<path d="M${26 + i * 11} 50v52"/>`).join("")}</g>
<path d="M8 30a6 6 0 0 1 6-6h132a6 6 0 0 1 6 6v10H8z" fill="#d9d4cc"/>
<path d="M20 28c0-2 2-3 4-3h112c2 0 4 1 4 3v6H20z" fill="#2f9fd8"/>
<path d="M28 30q8-3 16 0t16 0t16 0t16 0t16 0t16 0" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/>
<g fill="none" stroke="#c9d6df" stroke-width="2.4" stroke-linecap="round" opacity=".85"><path d="M52 20c-4-5 4-8 0-13"/><path d="M80 18c-4-5 4-8 0-13"/><path d="M108 20c-4-5 4-8 0-13"/></g>
</svg>`;
export const tubImage = `data:image/svg+xml,${encodeURIComponent(tub)}`;
export const hotTubConfig = {
  title: "Hot tub",
  kind: "spa",
  illustration: false,
  image: tubImage,
  water_temperature: "sensor.jacuzzi_temperature",
  heat_pump: "climate.jacuzzi",
  pump: "switch.jacuzzi_circulation",
  filtration_time: "sensor.jacuzzi_filtration",
  light: "light.jacuzzi_interieur",
  ph: "sensor.bayrol_ph",
  orp: "sensor.bayrol_redox",
  ph_setpoint: "number.bayrol_consigne_ph",
  orp_setpoint: "number.bayrol_consigne_redox",
  ranges: { orp_min: 700, orp_max: 850 },
  controller_name: "Bayrol controller",
  controller_entities: [
    { entity: "binary_sensor.bayrol_connexion", name: "Connection" },
    { entity: "binary_sensor.bayrol_debit", name: "Flow" },
    { entity: "binary_sensor.bayrol_entree_filtration", name: "Filtration input" },
    { entity: "sensor.bayrol_dosage_ph", name: "pH-minus dosing" },
    { entity: "sensor.bayrol_dosage_chlore", name: "Chlorine dosing" },
  ],
  extra_controls: [
    { entity: "switch.jacuzzi_jets_1", name: "Jets 1" },
    { entity: "switch.jacuzzi_jets_2", name: "Jets 2" },
    { entity: "switch.jacuzzi_soufflerie", name: "Blower" },
    { entity: "light.jacuzzi_exterieur", name: "Exterior light" },
  ],
  collapsed: ["advice", "filtration", "equipment"],
};
export const robotConfig = { ...poolConfig, robot: "vacuum.robot_piscine", collapsed: ["advice", "filtration", "equipment"] };

// The day of the screenshots, in the time zone of the machine (the page runs in the same one): 15:30.
export const MIDNIGHT = new Date(2026, 6, 14).getTime();
export const NOW = MIDNIGHT + 15.5 * 3600e3;

// The spa pump's history for the day (compressed states, as history/history_during_period returns them): on 08:00 to
// 10:30 and since 14:00, 4 h at 15:30. `midnight` defaults to the screenshots' day.
export const pumpHistory = (midnight = MIDNIGHT) => ({
  "switch.spa_pompe": [
    { s: "off", lu: midnight / 1000 },
    { s: "on", lu: (midnight + 8 * 3600e3) / 1000 },
    { s: "off", lu: (midnight + 10.5 * 3600e3) / 1000 },
    { s: "on", lu: (midnight + 14 * 3600e3) / 1000 },
  ],
});

// State overrides of the animated states (one GIF each) and of a few screenshots.
const calm = {
  "climate.pac_piscine": { state: "off", attributes: { ...states["climate.pac_piscine"].attributes, hvac_action: "off" } },
};
export const filtering = { ...calm };
export const heatingState = {};
export const lightOn = {
  ...calm,
  "switch.pompe_piscine": { state: "off" },
  "light.eclairage_piscine": { state: "on", attributes: { ...states["light.eclairage_piscine"].attributes, rgb_color: [196, 120, 255] } },
};
export const coverClosing = { ...calm, "switch.pompe_piscine": { state: "off" }, "cover.volet_piscine": { state: "closing", attributes: { friendly_name: "Pool cover" } } };
export const coverOpening = { ...calm, "switch.pompe_piscine": { state: "off" }, "cover.volet_piscine": { state: "opening", attributes: { friendly_name: "Pool cover" } } };
export const spaJets = {};
// The spa warming up after a refill: 34.5 °C for a 38 °C target, its heater heating.
export const spaHeating = {
  "sensor.spa_temperature": { state: "34.5" },
  "climate.spa_chauffage": { state: "heat", attributes: { ...states["climate.spa_chauffage"].attributes, hvac_action: "heating", current_temperature: 34.5 } },
};
// The hot tub's heating suspended by an external controller: its state, reason, resume conditions, ready time and last
// update, as entities of the controller (SmartTub itself exposes none of them: its thermostat only heats or idles).
export const availabilityConfig = {
  ...hotTubConfig,
  availability: {
    state: "sensor.regulation_etat",
    reason: { entity: "sensor.regulation_etat", attribute: "reason" },
    resume: [
      { entity: "binary_sensor.regulation_heures_creuses", name: "Off-peak tariff" },
      { entity: "sensor.regulation_puissance", name: "Available power", icon: "mdi:lightning-bolt" },
    ],
    ready_time: "sensor.regulation_pret_a",
    updated: "sensor.regulation_maj",
    stale_after: 15,
  },
  collapsed: ["advice", "filtration", "equipment", "controller"],
};
export const spaSuspended = {
  "sensor.jacuzzi_temperature": { state: "36" },
  "climate.jacuzzi": { state: "heat", attributes: { ...states["climate.jacuzzi"].attributes, current_temperature: 36 } },
};
// A pool that needs care: disinfection too low (the water turns green), the cover half closed and the pump stopped.
export const problems = {
  ...calm,
  "switch.pompe_piscine": { state: "off" },
  "sensor.piscine_orp": { state: "560" },
  "sensor.piscine_ph": { state: "7.5" },
  "sensor.sel_piscine": { state: "2.4" },
  "cover.volet_piscine": { state: "open", attributes: { current_position: 45, friendly_name: "Pool cover" } },
};

// The sauna at temperature, 42 min left of the session; then with its door left open while it heats.
const saunaClimate = states["climate.sauna"].attributes;
export const saunaReady = {
  "climate.sauna": { state: "heat", attributes: { ...saunaClimate, hvac_action: "idle", current_temperature: 85 } },
  "sensor.sauna_pret_dans": { state: "0" },
  "sensor.sauna_seance": { state: "42" },
  "sensor.sauna_humidite": { state: "18" },
};
export const saunaDoor = { "binary_sensor.sauna_porte": { state: "on" } };
