// The README screenshots (PNG) and animations (GIF) rendered by scripts/screenshots.mjs.
// Every capture has a twin in the other theme ("-dark" for a light capture, "-light" for a dark one)
// that shows exactly the same state: only the theme differs (checked by test/screenshots.test.mjs).
import { availabilityConfig, coverClosing, coverOpening, filtering, heatingState, hotTubConfig, lightOn, poolConfig, problems, robotConfig, saunaConfig, saunaDoor, saunaReady, spaConfig, spaHeating, spaJets, spaSuspended } from "./mock-states.mjs";

const pair = (base, other = "dark") => [
  { ...base, theme: other === "dark" ? "light" : "dark" },
  { ...base, file: `${base.file}-${other}`, theme: other === "dark" ? "dark" : "light" },
];

export const shots = [
  ...pair({ file: "card", type: "pool-card", width: 460, config: poolConfig }),
  ...pair({ file: "mini-card", type: "pool-mini-card", width: 380, config: poolConfig }),
  ...pair({ file: "mini-card-zoom", type: "pool-mini-card", width: 460, config: poolConfig, clicks: [".zoom"] }),
  ...pair({ file: "card-spa", type: "pool-card", width: 460, config: { ...spaConfig, collapsed: [] } }, "light"),
  // The spa warming up: when it is at temperature, the energy and the price of the heat-up and of a bath.
  ...pair({ file: "card-spa-heating", type: "pool-card", width: 460, config: { ...spaConfig, volume: 1500, price: 0.2516, collapsed: ["filtration", "equipment"] }, overrides: spaHeating }, "light"),
  ...pair({ file: "mini-card-robot", type: "pool-mini-card", width: 380, config: robotConfig }),
  ...pair({ file: "mini-card-spa", type: "pool-mini-card", width: 380, config: spaConfig }, "light"),
  ...pair({ file: "card-problems", type: "pool-card", width: 460, config: { ...poolConfig, collapsed: ["filtration"] }, overrides: problems }),
  ...pair({ file: "card-equipment", type: "pool-card", width: 460, config: { ...poolConfig, collapsed: ["advice", "filtration"] } }, "light"),
  // The pool robot cleaning: its ring, mode, time left and filter basket; it crawls along the pool's floor in the scene.
  ...pair({ file: "card-robot", type: "pool-card", width: 460, config: robotConfig }),
  // Stopping the pump while the heat pump heats asks first (popup at the top of the card).
  ...pair({ file: "card-confirm", type: "pool-card", width: 460, config: poolConfig, clicks: ['[data-action="pump"]'] }),
  // The sauna: heating (time to temperature, target buttons), its mini card ready with the session's time left, and its
  // door left open while it heats (an alert).
  ...pair({ file: "card-sauna", type: "pool-card", width: 460, config: saunaConfig }),
  ...pair({ file: "mini-card-sauna", type: "pool-mini-card", width: 380, config: saunaConfig, overrides: saunaReady }),
  ...pair({ file: "card-sauna-door", type: "pool-card", width: 460, config: saunaConfig, overrides: saunaDoor }, "light"),
  // A hot tub with the classic header and a picture of its own next to the big value, the setpoints of its chemistry
  // controller under the gauges, the controller's details unfolded and extra controls (jets, blower, exterior light);
  // its mini card (the compact view keeps its small drawn scene).
  ...pair({ file: "card-hot-tub", type: "pool-card", width: 460, config: hotTubConfig }),
  ...pair({ file: "mini-card-hot-tub", type: "pool-mini-card", width: 380, config: hotTubConfig }),
  // Its buttons in an order of its own, two by two.
  ...pair({ file: "card-controls", type: "pool-card", width: 380, config: { ...hotTubConfig, controls_columns: 2, controls_order: ["light", "light.jacuzzi_exterieur", "switch.jacuzzi_jets_1", "switch.jacuzzi_jets_2", "pump", "switch.jacuzzi_soufflerie"], collapsed: ["advice", "filtration", "equipment", "controller"] } }, "light"),
  // Its heating suspended by an external controller: the state, the reason, the resume conditions, the controller's ready
  // time and the card's own estimate, held.
  ...pair({ file: "card-availability", type: "pool-card", width: 460, config: availabilityConfig, overrides: spaSuspended }),
  // Narrow cards: the full card at 6 of 12 columns of a phone's Sections view and the mini card at 170 px.
  ...pair({ file: "card-narrow", type: "pool-card", width: 238, config: poolConfig }),
  ...pair({ file: "mini-card-narrow", type: "pool-mini-card", width: 170, config: poolConfig }),
];

// One looping GIF per distinct animation of the scene (each plays different keyframes):
//   filtering     — pump on: the water ripples and the jets push a current across the pool
//   heating       — the heat pump heats: its fan spins, its flame flickers and the water glows warm
//   light         — the underwater light glows and pulses in its color
//   cover-closing — the roller cover unrolls over the pool
//   cover-opening — the roller cover rolls back
//   spa-jets      — the spa's pump on: bubbles rise everywhere
//   sauna         — the sauna heating: its stones glow, steam rises and the fire burns in the heater
//   robot         — the pool robot cleaning: it crawls along the floor of the pool, a dotted trail behind it
export const gifs = [
  ...pair({ file: "filtering", type: "pool-card", width: 460, config: poolConfig, overrides: filtering, scene: true }),
  ...pair({ file: "heating", type: "pool-card", width: 460, config: poolConfig, overrides: heatingState, scene: true }),
  ...pair({ file: "light", type: "pool-card", width: 460, config: poolConfig, overrides: lightOn, scene: true }, "light"),
  ...pair({ file: "cover-closing", type: "pool-card", width: 460, config: poolConfig, overrides: coverClosing, scene: true }),
  ...pair({ file: "cover-opening", type: "pool-card", width: 460, config: poolConfig, overrides: coverOpening, scene: true }, "light"),
  ...pair({ file: "robot", type: "pool-card", width: 460, config: robotConfig, scene: true }),
  ...pair({ file: "sauna", type: "pool-card", width: 460, config: saunaConfig, scene: true }),
  ...pair({ file: "spa-jets", type: "pool-card", width: 460, config: spaConfig, overrides: spaJets, scene: true }, "light"),
];
