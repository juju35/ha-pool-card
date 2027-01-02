// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------
import { ICONS } from "./core.js";
import { clamp, domainOf, esc, fmtHours, fmtNum, humanize, intlLocale, norm, num, svgIcon, t, toHours, valid } from "./helpers.js";
import { DEFAULT_COLLAPSED, METRIC_ROLES, SENSOR_ROLES, autoDevice, deviceName, kindOf, robotParts, setupOf } from "./entity-roles-discovery.js";
import { saunaSetupOf, sessionHours } from "./sauna.js";
import { RANK, levelOf, rangeOf, scaleOf, tdsRange, trackOf, worst } from "./water-quality.js";
import { HISTORY_MS, coverInfo, heating, isOffOption, isOn, midnight, pumpOn, runHours, speedsOf } from "./equipment.js";
import { climateKeyOf, forecastBefore, heatKeyOf, historyPoints, mappingOf, mappingsOf, readMapping, readTime } from "./availability.js";
import { FIRE, isNight, lawnSvg, saunaSvg, sceneSvg } from "./animated-water.js";
import { BASE_STYLE, FULL_STYLE, MINI_STYLE } from "./styles.js";
import { rcMorph } from "./in-place-redraw.js";

export let pcUid = 0;

// A text's whole width (px, fractional), cut or not: its text measured by a range, which neither the ellipsis nor the
// box clips — scrollWidth and clientWidth are whole pixels, so a text cut by less than one went unseen.
export const pcTextWidth = (el) => {
  let w = 0;
  try {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    w = range.getBoundingClientRect().width;
  } catch {
    // No range (an old engine): the box's measures below.
  }
  return Math.max(w, el.scrollWidth > el.clientWidth ? el.scrollWidth : el.getBoundingClientRect().width);
};

// Home Assistant dialogs (more-info opened from the card): a click there is not a click elsewhere on the page.
export const DIALOG_TAGS = new Set(["HA-MORE-INFO-DIALOG", "HA-DIALOG", "DIALOG"]);
export const isOutside = (card, ev) => {
  const path = ev.composedPath();
  return !path.includes(card) && !path.some((n) => DIALOG_TAGS.has(n.tagName));
};
// After the popup closes, clicks are ignored this long (second click of a double click on OK).
export const CONFIRM_GUARD_MS = 400;

// "A click elsewhere" is caught on the pointer, not only on the click event: on iOS (Safari and the companion app)
// a tap on something that is not clickable (the background, an empty spot, a card with no action) sends no click to
// the page. The handler runs when the press and the release are both outside the card (a slider dragged out of the
// card does not count, and a scroll cancels the pointer); keyboard clicks (no click count) still go through the click
// event. The handler keeps its own checks (dialogs opened from the card…). `tap(ev)` is for the tests.
export const watchOutside = (card, handler) => {
  let downOutside = false;
  const outside = (ev) => !ev.composedPath().includes(card);
  const onDown = (ev) => {
    downOutside = outside(ev);
  };
  const onUp = (ev) => {
    if (downOutside && outside(ev)) handler(ev);
    downOutside = false;
  };
  const onClick = (ev) => {
    if (ev.detail === 0) handler(ev);
  };
  return {
    on() {
      document.addEventListener("pointerdown", onDown, true);
      document.addEventListener("pointerup", onUp, true);
      document.addEventListener("click", onClick, true);
    },
    off() {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("click", onClick, true);
    },
    tap(ev) {
      onDown(ev);
      onUp(ev);
    },
  };
};

// Target − / +: the wait after the last tap before the target is sent, how long a sent target waits to be reported
// by Home Assistant, how long a failure stays shown.
export const TARGET_DEBOUNCE = 600;
export const TARGET_CONFIRM = 30000;
export const TARGET_FAILED_SHOWN = 8000;

export class PoolCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._uid = `-${++pcUid}`;
    this._html = "";
    this._toggled = new Map();
    this._pendingTemp = new Map();
    this._tempFailed = new Set();
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    // Enter / Space on an element with the button role acts as a click.
    this.shadowRoot.addEventListener("keydown", (ev) => {
      // Used from the keyboard: the focus is kept across the rewrites again.
      this._byPointer = false;
      if ((ev.key !== "Enter" && ev.key !== " ") || ev.target?.getAttribute?.("role") !== "button") return;
      ev.preventDefault();
      ev.target.click();
    });
    // No rewrite of the card between the press and the release: Home Assistant updates the card several times a
    // second, and a rewrite under the pointer replaces the element pressed, so that the click lands on the card
    // itself and does nothing. The pending render is done once released (after the click). A press also means the
    // pointer is in use: the focus is not put back on the clicked element after a rewrite (no focus ring).
    this.shadowRoot.addEventListener("pointerdown", () => {
      this._byPointer = true;
      this._pressing = true;
      window.addEventListener("pointerup", this._onPressEnd, true);
      window.addEventListener("pointercancel", this._onPressEnd, true);
    });
    this._onPressEnd = () => {
      window.removeEventListener("pointerup", this._onPressEnd, true);
      window.removeEventListener("pointercancel", this._onPressEnd, true);
      setTimeout(() => {
        if (!this._pressing) return;
        this._pressing = false;
        if (this._dirty) {
          this._dirty = false;
          this._update();
        }
      }, 0);
    };
    this._onKey = (ev) => {
      if (ev.key !== "Escape" || !this._confirm) return;
      ev.stopPropagation();
      this._closeConfirm();
    };
  }

  static getConfigElement() {
    return document.createElement("pool-card-editor");
  }

  static getStubConfig(hass) {
    const id = hass && autoDevice(hass);
    return id ? { device: id } : {};
  }

  getCardSize() {
    return 9;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    this._config = { ...config };
    this.toggleAttribute?.("hide-title", config.show_title === false);
    this.toggleAttribute?.("hide-subtitle", config.show_subtitle === false);
    this._html = "";
    this._lastDeps = null;
    this._update();
  }

  // Home Assistant pushes a new hass on every state change: the card is only rebuilt when something it shows changed.
  set hass(hass) {
    this._hass = hass;
    if (this._pendingTemp.size) this._confirmTargets(hass);
    const deps = this._deps();
    const prev = this._lastDeps;
    if (deps && prev && deps.length === prev.length && deps.every((d, i) => d === prev[i])) return;
    this._lastDeps = deps;
    this._update();
  }

  get hass() {
    return this._hass;
  }

  _deps() {
    const h = this._hass;
    if (!h || !this._config) return null;
    const sauna = saunaSetupOf(h, this._config);
    if (sauna) {
      if (sauna.error) return null;
      // A timer's time left moves on its own: redrawn every minute (see the tick in connectedCallback).
      const timer = domainOf(sauna.roles.session) === "timer" ? Math.floor(Date.now() / 60000) : null;
      return [h.entities, h.devices, h.language, h.locale, h.themes?.darkMode, timer, ...Object.values(sauna.roles).map((id) => h.states[id])];
    }
    const setup = setupOf(h, this._config);
    if (setup.error) return null;
    const ids = [...Object.values(setup.roles), ...this._listIds()];
    if (setup.roles.robot) ids.push(...Object.values(robotParts(h, setup.roles.robot)));
    const rt = this._runtime(setup.roles);
    // The controller's times (time left, age of its last update) move on their own: redrawn every minute.
    const avail = this._availConfig();
    if (avail) ids.push(...["state", "reason", "resume", "ready_time", "updated"].flatMap((k) => mappingsOf(avail[k])).map((x) => x.entity));
    const minute = avail ? Math.floor(Date.now() / 60000) : null;
    return [h.entities, h.devices, h.language, h.locale, h.themes?.darkMode, minute, rt === null ? null : Math.round(rt * 60), ...ids.map((id) => h.states[id])];
  }

  // The entities of the YAML lists (controller details, extra controls): an entity id, or `{ entity, name, icon }`.
  _list(key) {
    const list = this._config?.[key];
    if (!Array.isArray(list)) return [];
    return list.map((x) => (typeof x === "string" ? { entity: x } : x && typeof x === "object" ? x : null)).filter((x) => typeof x?.entity === "string" && x.entity);
  }

  _listIds() {
    return [...this._list("controller_entities"), ...this._list("extra_controls")].map((x) => x.entity);
  }

  connectedCallback() {
    // A click elsewhere on the page folds the sections back to their defaults and closes the popup.
    this._onOutside ??= (ev) => {
      if ((!this._toggled.size && !this._confirm) || !isOutside(this, ev)) return;
      this._toggled = new Map();
      if (this._confirm) this._closeConfirm();
      else this._update();
    };
    (this._onOutsideWatch ??= watchOutside(this, (ev) => this._onOutside(ev))).on();
    // A new width (or the web font loaded): the status pill is fitted again, in the next frame.
    if (typeof ResizeObserver === "function") {
      this._resize ??= new ResizeObserver((entries) => {
        // The exact width: a CSS breakpoint crossed by a fraction of a pixel changes the header too.
        const w = entries.at(-1).contentRect.width;
        if (w === this._fitWidth) return;
        this._fitWidth = w;
        cancelAnimationFrame(this._fitFrame);
        this._fitFrame = requestAnimationFrame(() => this._fitPill());
      });
      this._resize.observe(this);
    }
    document.fonts?.ready?.then(() => this._fitPill());
    // Back on the page after leaving it: rendered again in its default state.
    this._update?.();
    if (this._confirm) window.addEventListener("keydown", this._onKey);
    // The filtration time of the day moves on its own while the pump runs: re-checked every minute.
    clearInterval(this._tick);
    this._tick = setInterval(() => {
      if (this._hass) this.hass = this._hass;
    }, 60000);
  }

  // A pill on a line of its own leaves it for a moment to be measured: the card keeps the height it had before the
  // drawing meanwhile, or a page scrolled to its end would move up.
  _fitPill() {
    const { style } = this;
    if (style) style.minHeight = `${this._fitHeight || 0}px`;
    this._measurePill();
    if (!style) return;
    style.minHeight = "";
    this._fitHeight = this.offsetHeight;
  }

  // The status pill goes right after the title only when the whole title and the whole label fit there; otherwise it
  // takes a line of its own under the subtitle (.below, the subtitle kept to one line, its whole text in its tooltip).
  // When the label does not fit that line either, or the banner has no room for the lines above its ground strip, the
  // pill keeps its dot only (.dot-only, back beside the title when the dot fits there). Measured after render, so that
  // it holds in every language.
  _measurePill() {
    const root = this.shadowRoot;
    if (!root?.querySelectorAll || typeof getComputedStyle !== "function") return;
    for (const t of root.querySelectorAll(".titles")) {
      const chip = t.querySelector(".title-row > .chip");
      t.classList.remove("below", "dot-only");
      if (!chip?.getClientRects().length) continue;
      const row = chip.parentElement;
      const name = row.querySelector(".name");
      const fits = () => {
        let title = 0;
        if (name && getComputedStyle(name).display !== "none") {
          const cs = getComputedStyle(name);
          title = pcTextWidth(name) + (parseFloat(cs.marginLeft) || 0) + (parseFloat(cs.marginRight) || 0) +
            (parseFloat(getComputedStyle(row).columnGap) || 0);
        }
        return title + chip.getBoundingClientRect().width <= row.getBoundingClientRect().width + 0.05;
      };
      if (fits()) continue;
      t.classList.add("below");
      for (const sub of t.querySelectorAll(".sub")) sub.title = sub.scrollWidth > sub.clientWidth ? sub.textContent.trim() : "";
      const text = chip.querySelector(".chip-text");
      const banner = t.closest(".banner");
      const tb = t.getBoundingClientRect();
      const bb = banner?.getBoundingClientRect();
      const ground = banner ? parseFloat(getComputedStyle(banner).getPropertyValue("--pc-g")) || 0 : 0;
      const tall = !!bb && (tb.top < bb.top - 0.5 || tb.bottom > bb.bottom - ground + 0.5);
      if (!tall && !(text && pcTextWidth(text) > text.getBoundingClientRect().width + 0.05)) continue;
      t.classList.add("dot-only");
      t.classList.remove("below");
      if (!fits()) t.classList.add("below");
    }
  }

  disconnectedCallback() {
    clearInterval(this._tick);
    this._tick = null;
    this._onOutsideWatch?.off();
    this._resize?.disconnect();
    this._fitWidth = null;
    this._pressing = false;
    window.removeEventListener("pointerup", this._onPressEnd, true);
    window.removeEventListener("pointercancel", this._onPressEnd, true);
    // Left (another dashboard view, a conditional card hidden): back to the default state, so that the card does
    // not come back unfolded or with its popup open.
    this._toggled = new Map();
    this._confirm = null;
    window.removeEventListener("keydown", this._onKey);
    // A target still adding up is sent now: leaving the page does not lose the taps.
    for (const [id, p] of this._pendingTemp) if (p.timer) this._sendTarget(id, p);
  }

  _t(key, vars) {
    return t(this._hass, this._config, key, vars);
  }

  _locale() {
    return intlLocale(this._hass, this._config);
  }

  // A thermostat whose target is being changed (see _stepTarget) shows its provisional target, not the last one Home
  // Assistant confirmed.
  _s(id) {
    const s = id ? this._hass.states[id] : undefined;
    const p = s && this._pendingTemp?.get(id);
    return p ? { ...s, attributes: { ...s.attributes, temperature: p.value } } : s;
  }

  // Target − / +: the taps add up on the card, the provisional target shown at once, and one `set_temperature` goes
  // out TARGET_DEBOUNCE ms after the last tap. Kept until Home Assistant reports it (a late state of the old target
  // does not overwrite it), dropped after TARGET_CONFIRM ms without; a failed call shows the last confirmed target
  // again with a warning.
  _stepTarget(id, s, up) {
    const a = s.attributes || {};
    const step = a.target_temp_step || (/F/.test(this._hass.config?.unit_system?.temperature || "") ? 1 : 0.5);
    let v = a.temperature + (up ? step : -step);
    if (Number.isFinite(a.min_temp)) v = Math.max(a.min_temp, v);
    if (Number.isFinite(a.max_temp)) v = Math.min(a.max_temp, v);
    v = Math.round(v * 10) / 10;
    const prev = this._pendingTemp.get(id);
    clearTimeout(prev?.timer);
    this._tempFailed.delete(id);
    const p = { value: v };
    p.timer = setTimeout(() => this._sendTarget(id, p), TARGET_DEBOUNCE);
    this._pendingTemp = new Map(this._pendingTemp).set(id, p);
    this._update();
  }

  _sendTarget(id, p) {
    if (this._pendingTemp.get(id) !== p) return;
    clearTimeout(p.timer);
    p.timer = null;
    if (this._hass.states[id]?.attributes?.temperature === p.value) return this._dropTarget(id, p);
    p.sent = true;
    let r;
    try {
      r = this._hass.callService("climate", "set_temperature", { entity_id: id, temperature: p.value });
    } catch (e) {
      r = Promise.reject(e);
    }
    p.wait = setTimeout(() => this._dropTarget(id, p), TARGET_CONFIRM);
    Promise.resolve(r).catch(() => {
      if (this._pendingTemp.get(id) !== p) return;
      this._dropTarget(id, p);
      this._tempFailed = new Set(this._tempFailed).add(id);
      clearTimeout(this._tempFailedTimer);
      this._tempFailedTimer = setTimeout(() => {
        this._tempFailed = new Set();
        this._update();
      }, TARGET_FAILED_SHOWN);
      this._update();
    });
  }

  _dropTarget(id, p) {
    if (this._pendingTemp.get(id) !== p) return;
    clearTimeout(p.timer);
    clearTimeout(p.wait);
    const next = new Map(this._pendingTemp);
    next.delete(id);
    this._pendingTemp = next;
    this._update();
  }

  // A sent target that Home Assistant now reports is confirmed: the card follows Home Assistant again.
  _confirmTargets(hass) {
    for (const [id, p] of this._pendingTemp) {
      if (p.sent && hass.states?.[id]?.attributes?.temperature === p.value) {
        clearTimeout(p.wait);
        const next = new Map(this._pendingTemp);
        next.delete(id);
        this._pendingTemp = next;
      }
    }
  }

  // Service call whose failure Home Assistant already reports (toast): handled so that it is not "Uncaught (in promise)".
  _call(domain, service, data) {
    return Promise.resolve(this._hass.callService(domain, service, data)).catch(() => {});
  }

  _update() {
    if (!this._hass || !this._config) return;
    // Held while the card is pressed (see the constructor): drawn once released.
    if (this._pressing) {
      this._dirty = true;
      return;
    }
    this._dirty = false;
    let html = this._render();
    if (this._confirm) html = html.replace(/<ha-card>([\s\S]*)<\/ha-card>\s*$/, (_, inner) => `<ha-card class="dialog-open">${inner}${this._confirmHtml()}</ha-card>`);
    if (html === this._html) return;
    // For the keyboard only: after a click, it would draw the focus ring on the clicked element.
    const focused = this._byPointer ? null : this.shadowRoot.activeElement;
    const key = focused?.dataset ? JSON.stringify({ ...focused.dataset }) : null;
    this._html = html;
    // In place (see rcMorph): the nodes stay, so the card keeps its height, its animations and its focus.
    rcMorph(this.shadowRoot, html);
    this._fitPill();
    // The element that had the keyboard focus gets it back once rewritten.
    // The popup's safe choice (Cancel) gets the focus: Enter or Space right after the click does not stop the pump.
    if (this._confirm) this.shadowRoot.querySelector('.modal [data-action="confirm_cancel"]')?.focus({ preventScroll: true });
    else if (key && key !== "{}") {
      for (const el of this.shadowRoot.querySelectorAll("[data-action], [data-entity]")) {
        if (JSON.stringify({ ...el.dataset }) === key) {
          el.focus({ preventScroll: true });
          break;
        }
      }
    }
  }

  // ----- Model -------------------------------------------------------------

  // Everything a render shows, computed once per render.
  _model() {
    const sauna = saunaSetupOf(this._hass, this._config);
    if (sauna) return sauna.error ? sauna : this._saunaModel(sauna);
    const setup = setupOf(this._hass, this._config);
    if (setup.error) return setup;
    const { roles } = setup;
    const c = this._config;
    const name = c.title || deviceName(setup.device) || "";
    const kind = kindOf(c, `${name} ${deviceName(setup.device)}`);
    const metrics = {};
    for (const role of SENSOR_ROLES) {
      let s = this._s(roles[role]);
      // Water temperature: the heat pump's current temperature when there is no water sensor.
      if (!s && role === "water_temperature") {
        const hp = this._s(roles.heat_pump);
        const v = hp?.attributes?.current_temperature;
        if (Number.isFinite(v))
          s = { entity_id: hp.entity_id, state: String(v), attributes: { unit_of_measurement: this._hass.config?.unit_system?.temperature || "°C" } };
      }
      if (!s) continue;
      const unit = s.attributes?.unit_of_measurement || "";
      const range = rangeOf(role, unit, kind, c.ranges || {});
      const v = num(s);
      metrics[role] = { role, entity: s.entity_id, v, unit: range.unit, range, ...levelOf(range, v) };
      // The controller's setpoint of the measure (`ph_setpoint`, `orp_setpoint`), shown under its gauge.
      const sp = num(this._s(roles[`${role}_setpoint`]));
      if (sp !== null) metrics[role].setpoint = sp;
    }
    if (metrics.tds) {
      const range = tdsRange(metrics.tds.range, metrics.salt, roles.electrolyser, c.ranges || {});
      metrics.tds = { ...metrics.tds, range, ...levelOf(range, metrics.tds.v) };
    }
    const quality = METRIC_ROLES.filter((r) => metrics[r]);
    const levels = quality.map((r) => metrics[r].cls).filter((l) => l !== "cold" && l !== "idle");
    const pump = this._s(roles.pump);
    const hp = this._s(roles.heat_pump);
    const electro = this._s(roles.electrolyser);
    const robot = roles.robot ? this._robot(roles.robot) : null;
    const tips = [];
    for (const r of quality) {
      const m = metrics[r];
      if (!m.side) continue;
      // A spa too hot is a health matter (40 °C at most), a pool too warm an algae matter.
      const key = r === "water_temperature" ? `temp_${m.side}${m.side === "high" && kind === "spa" ? "_spa" : ""}` : `${r}_${m.side}`;
      tips.push({ cls: m.cls === "cold" ? "cold" : m.cls, key });
    }
    // Equipment that needs water flow, running while the pump is stopped.
    if (pump && valid(pump) && !pumpOn(pump)) {
      if (heating(hp)) tips.push({ cls: "crit", key: "heat_no_flow" });
      if (electro && ["switch", "input_boolean"].includes(domainOf(electro.entity_id)) && electro.state === "on") tips.push({ cls: "warn", key: "electrolyser_no_flow" });
    }
    tips.sort((a, b) => RANK[b.cls] - RANK[a.cls]);
    // A cold water is not a water quality problem: it counts as a measure in range.
    const measured = quality.map((r) => metrics[r].cls).filter((l) => l !== "idle").map((l) => (l === "cold" ? "ok" : l));
    const status = worst([...measured, ...tips.map((tip) => tip.cls).filter((l) => l !== "cold")]);
    // The water turns green when the disinfection is too low, teal on any other critical value.
    const disinfection = ["orp", "chlorine"].some((r) => metrics[r]?.cls === "crit" && metrics[r].side === "low");
    const water = disinfection ? "water-green" : levels.includes("crit") ? "water-warn" : "water-ok";
    return { ...setup, name: name || this._t(kind), kind, metrics, quality, tips, status, water, pump, hp, electro, robot };
  }

  // The sauna: its heater (a climate, or a switch with `target_temperature`), temperature (the heater's current one
  // when there is no sensor), humidity, door, time to temperature and session. Ready once within 1 °C (2 °F) of the
  // target; the door open while it heats is an alert.
  _saunaModel(setup) {
    const c = this._config;
    const r = setup.roles;
    const heater = this._s(r.heater);
    const climate = domainOf(r.heater) === "climate";
    const tempS = this._s(r.temperature);
    let temp = num(tempS);
    let unit = tempS?.attributes?.unit_of_measurement || "";
    if (temp === null && climate && Number.isFinite(heater?.attributes?.current_temperature)) temp = heater.attributes.current_temperature;
    if (!unit) unit = this._hass.config?.unit_system?.temperature || "°C";
    const t = climate ? heater?.attributes?.temperature : parseFloat(c.target_temperature);
    const target = Number.isFinite(t) ? t : null;
    const online = valid(heater) || (!heater && temp !== null);
    const on = valid(heater) && (climate ? heater.state !== "off" : heater.state === "on");
    const ready = on && target !== null && temp !== null && temp >= target - (/F/.test(unit) ? 2 : 1);
    const heatingNow = on && !ready;
    const door = this._s(r.door);
    const doorOpen = valid(door) && door.state === "on";
    const readyIn = heatingNow ? toHours(this._s(r.ready_time)) : null;
    const sessionLeft = sessionHours(this._s(r.session));
    const tips = doorOpen && on ? [{ cls: "crit", key: "door_open_heating" }] : [];
    const cls = !online ? "idle" : doorOpen && on ? "crit" : heatingNow ? "warn" : ready ? "ok" : "idle";
    const label = !online ? "unavailable" : doorOpen && on ? "door_open" : heatingNow ? "heating" : ready ? "sauna_ready" : "off";
    const name = c.title || deviceName(setup.device) || this._t("sauna");
    return {
      ...setup,
      kind: "sauna",
      name,
      climate,
      temp,
      unit,
      target,
      humidity: num(this._s(r.humidity)),
      online,
      on,
      ready,
      heating: heatingNow,
      doorOpen,
      readyIn: readyIn !== null && readyIn > 0 ? readyIn : null,
      sessionLeft,
      tips,
      cls,
      status: cls,
      label: this._t(label),
      // How far the cabin is from the target, for the thermometer and the progress bar.
      level: target && temp !== null ? clamp(temp / target, 0, 1) : 0,
    };
  }

  // The pool robot: its state (a vacuum's, or on / off for a plug), whether it cleans, the time left of its cycle, its
  // mode, filter basket and battery.
  _robot(id) {
    const st = this._s(id);
    const d = domainOf(id);
    const parts = robotParts(this._hass, id);
    let state = !valid(st) ? "unavailable" : d === "vacuum" ? st.state : st.state === "on" ? "cleaning" : "off";
    if (!["cleaning", "returning", "docked", "paused", "error", "idle", "off", "unavailable"].includes(state)) state = "idle";
    const left = parts.left ? toHours(this._s(parts.left)) : null;
    const total = parts.total ? toHours(this._s(parts.total)) : null;
    const filter = this._s(parts.filter);
    let filterFull = null;
    if (valid(filter)) filterFull = domainOf(filter.entity_id) === "binary_sensor" ? filter.state === "on" : /full|plein|voll|lleno|pieno|clog|dirty|sale|sporco|sucio/.test(norm(filter.state));
    const mode = this._s(parts.mode);
    const battery = parts.battery ? num(this._s(parts.battery)) : Number.isFinite(st?.attributes?.battery_level) ? st.attributes.battery_level : null;
    const label = ["cleaning", "returning", "docked", "paused", "error"].includes(state) ? `robot_${state}` : state;
    return {
      id,
      d,
      st,
      state,
      on: state === "cleaning",
      label,
      left: state === "cleaning" || state === "paused" ? left : null,
      total,
      parts,
      mode: valid(mode) ? { id: mode.entity_id, options: mode.attributes?.options || [], current: mode.state } : null,
      filterFull,
      battery,
      features: Number(st?.attributes?.supported_features) || 0,
    };
  }

  // Hours the pump ran today: the filtration time sensor when set, else the pump's history (read with the history
  // websocket API, at most every 5 minutes and whenever the pump changes state), plus the time since while it runs.
  _runtime(roles) {
    const sensor = this._s(roles.filtration_time);
    if (sensor) return toHours(sensor);
    const pump = this._s(roles.pump);
    if (!pump || typeof this._hass.callWS !== "function") return null;
    const now = Date.now();
    const day = midnight(now);
    const rt = this._rt;
    const fresh = rt && rt.id === pump.entity_id && rt.day === day && rt.changed === pump.last_changed && now - rt.at < HISTORY_MS;
    if (!fresh) this._fetchRuntime(pump, day, now);
    if (!rt || rt.id !== pump.entity_id || rt.day !== day || rt.hours === null) return null;
    return rt.hours + (pumpOn(pump) ? Math.max(0, now - rt.at) / 3.6e6 : 0);
  }

  _fetchRuntime(pump, day, now) {
    const id = pump.entity_id;
    if (this._rtLoading === id) return;
    this._rtLoading = id;
    const isSelect = domainOf(id) === "select";
    Promise.resolve(
      this._hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(day).toISOString(),
        end_time: new Date(now).toISOString(),
        entity_ids: [id],
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      }),
    )
      .then((res) => {
        const on = isSelect ? (s) => !!s && !isOffOption(s) && !["unknown", "unavailable"].includes(s) : (s) => s === "on";
        this._rt = { id, day, at: now, changed: pump.last_changed, hours: runHours(res?.[id], day, now, on) };
      })
      .catch(() => {
        // No history (recorder excluded…): no time shown, tried again later.
        this._rt = { id, day, at: now, changed: pump.last_changed, hours: null };
      })
      .finally(() => {
        this._rtLoading = null;
        this._lastDeps = null;
        if (this._hass) this.hass = this._hass;
      });
  }

  // Daily target in hours: the option, the target sensor (iopool's recommendation), or the usual rule for a pool,
  // water temperature in °C divided by two.
  _target(m) {
    const opt = parseFloat(this._config.filtration_hours);
    if (Number.isFinite(opt) && opt > 0) return { hours: clamp(opt, 0, 24), rule: false };
    const s = this._s(m.roles.filtration_target);
    const h = toHours(s);
    if (h !== null && h > 0) return { hours: clamp(h, 0, 24), rule: false };
    const w = m.metrics.water_temperature;
    if (m.kind === "pool" && w && w.v !== null) {
      const c = /F/.test(w.unit) ? ((w.v - 32) * 5) / 9 : w.v;
      if (c > 0) return { hours: clamp(Math.round(c) / 2, 1, 24), rule: true };
    }
    return null;
  }

  // ----- Rendering ---------------------------------------------------------

  _statusText(status) {
    return this._t(`status_${status}`);
  }

  // The header icon's colour tells the state: red or amber when the water needs care, the accent while something
  // runs or shines (filtration, heating, cover moving, light on), grey at rest.
  _iconCls(m) {
    if (m.kind === "sauna") return m.cls;
    if (m.status === "crit" || m.status === "warn") return m.status;
    const s = this._scene(m);
    return s.running || s.light ? "active" : "idle";
  }

  _illustrated() {
    return this._config.illustration !== false;
  }

  // `image`: a picture of your own (`/local/…`, a URL) next to the big value, in place of the drawn scene, used only
  // with `illustration: false` (the illustrated banner keeps its drawing, the compact mini card its small scene);
  // fitted whole in the scene's box and standing on its bottom edge.
  _image() {
    const img = this._config.image;
    return typeof img === "string" && img.trim() ? img.trim() : "";
  }

  _imageSvg(w, h) {
    return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><image class="custom-image" href="${esc(this._image())}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMax meet"/></svg>`;
  }

  // The illustrated banner (the pool on its lawn, the title on the grass), or the classic header with
  // `illustration: false`.
  _header(m, sub) {
    const label = m.kind === "sauna" ? m.label : this._statusText(m.status);
    const icon = `<div class="type-icon ${this._iconCls(m)}">${m.kind === "sauna" ? `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${FIRE}"/></svg>` : svgIcon(m.kind === "spa" ? ICONS.spa : ICONS.pool)}</div>`;
    // The status pill, in the header icon's colour.
    const chip = `<span class="chip ${this._iconCls(m)}" title="${esc(label)}" aria-label="${esc(label)}"><span class="dot"></span><span class="chip-text">${esc(label)}</span></span>`;
    const titles = (zoom) => `
        <div class="titles">
          <div class="title-row">
            <div class="name">${esc(m.name)}</div>
            ${chip}${zoom}
          </div>
          ${sub ? `<div class="sub">${esc(sub)}</div>` : ""}
        </div>`;
    if (!this._illustrated()) return `<div class="header">${icon}${titles(this._zoomButton())}</div>`;
    const night = isNight(this._hass, this._config);
    if (m.kind === "sauna")
      return `
      <div class="banner sauna${night ? " night" : ""}">
        ${this._saunaScene(m, night)}
        <div class="htext">${icon}${titles("")}</div>
        ${this._zoomButton()}
        <div class="ground g-bench"></div>
      </div>`;
    return `
      <div class="banner${night ? " night" : ""}">
        ${lawnSvg(this._uid, night)}${this._sceneHtml(m, night)}
        <div class="htext">${icon}${titles("")}</div>
        ${this._zoomButton()}
        <div class="ground g-coping"></div>
      </div>`;
  }

  _zoomButton() {
    return "";
  }

  _errorCard(key) {
    return `<style>${BASE_STYLE}</style><ha-card><div class="warning">${esc(
      key === "unknown_device" ? `${this._t(key)}: ${this._config.device}` : this._t(key),
    )}</div></ha-card>`;
  }

  _value(metric) {
    const unit = metric.role === "ph" ? "" : metric.unit;
    const v = fmtNum(metric.v, metric.range.digits, this._locale());
    return { v, unit };
  }

  _subtitle(m) {
    if (!m.pump) return this._t(m.kind);
    if (!valid(m.pump)) return this._t("unavailable");
    const rt = this._runtime(m.roles);
    const state = this._t(pumpOn(m.pump) ? "filtering" : "stopped");
    return rt === null ? state : `${state} · ${this._t("today_time", { time: fmtHours(rt, this._locale()) })}`;
  }

  // State of the scene: what animates it, and what it draws.
  _scene(m) {
    const light = this._s(m.roles.light);
    const cover = this._s(m.roles.cover);
    const lightOn = isOn(light);
    const rgb = light?.attributes?.rgb_color;
    const lightColor = lightOn && Array.isArray(rgb) && rgb.length === 3 ? `rgb(${rgb.map((x) => clamp(Math.round(x), 0, 255)).join(",")})` : "";
    // Cover: fully drawn when closed, by its position when it reports one; animated while it moves.
    let coverPart = 0;
    let coverMove = "";
    if (valid(cover)) {
      const ci = coverInfo(cover, this._config.invert_cover);
      coverPart = ci.part;
      coverMove = ci.moving;
    }
    const s = {
      filtering: pumpOn(m.pump),
      spa: m.kind === "spa",
      heat: heating(m.hp),
      heatPump: !!m.hp,
      light: lightOn,
      lightColor,
      cover: coverPart,
      coverMove,
      hasCover: !!cover,
      robot: m.robot && this._config.show_robot !== false ? { on: m.robot.on } : null,
    };
    s.running = s.filtering || s.heat || !!coverMove || !!s.robot?.on;
    return s;
  }

  // The scene: in the banner (`night` given: drawn from the deck's top edge, dark at night), else beside the big value.
  // `image` (true in the card's body only): the user's picture instead of the drawing.
  _sceneHtml(m, night, image = false) {
    const s = this._scene(m);
    const banner = night !== undefined;
    const dark = (banner ? night : this._hass.themes?.darkMode) ? " dark" : "";
    const own = image && !!this._image();
    const svg = own ? this._imageSvg(120, 96) : sceneSvg({ ...s, uid: this._uid, ...(banner ? { viewBox: "0 6 120 90" } : {}) });
    return `<div class="scene clickable ${m.water}${dark}${own ? " custom" : ""}${s.running ? " running" : ""}" role="button" tabindex="0" aria-label="${esc(m.name)}" data-entity="${esc(m.metrics.water_temperature?.entity || m.roles.pump || "")}">${svg}</div>`;
  }

  _hero(m) {
    const w = m.metrics.water_temperature;
    const air = m.metrics.air_temperature;
    const cover = this._s(m.roles.cover);
    const lines = [];
    if (air) {
      const a = this._value(air);
      lines.push(`<div class="line clickable" role="button" tabindex="0" data-entity="${esc(air.entity)}">${svgIcon(ICONS.air)}<span>${esc(this._t("air"))} <b>${esc(a.v)} ${esc(a.unit)}</b></span></div>`);
    }
    if (heating(m.hp)) lines.push(`<div class="line warn">${svgIcon(ICONS.heat_pump)}<span>${esc(this._t("heating"))}</span></div>`);
    lines.push(this._robotLine(m));
    const coverHero = valid(cover) ? coverInfo(cover, this._config.invert_cover) : null;
    if (coverHero && (coverHero.closed || coverHero.moving)) {
      lines.push(`<div class="line">${svgIcon(ICONS.cover)}<span>${esc(`${this._t("cover")} · ${this._t(coverHero.key)}`)}</span></div>`);
    }
    const compact = this._compact();
    const big = w
      ? `<div class="big clickable" role="button" tabindex="0" data-entity="${esc(w.entity)}" aria-label="${esc(`${this._t("water_temperature")} ${this._value(w).v} ${w.unit}`)}"><span class="val">${esc(this._value(w).v)}<small>${esc(w.unit)}</small></span><span class="lbl">${esc(this._t("water"))}</span></div>`
      : "";
    return `<div class="hero">${compact || this._illustrated() ? "" : this._sceneHtml(m, undefined, true)}<div class="info">${compact ? `<div class="pair">${big}${this._heroTarget(m)}</div>` : big}${lines.join("")}</div></div>`;
  }

  // Control buttons of the equipment that can be switched: pump, light, heat pump, cover, electrolyser.
  // The robot while it cleans, with the time left of its cycle (hero of the full card, line of the mini card).
  _robotLine(m) {
    if (!m.robot?.on || this._config.show_robot === false) return "";
    const left = m.robot.left != null ? ` · ${this._t("time_left", { time: fmtHours(m.robot.left, this._locale()) })}` : "";
    return `<div class="line clickable" role="button" tabindex="0" data-entity="${esc(m.robot.id)}">${svgIcon(ICONS.robot)}<span>${esc(`${this._t("robot")} · ${this._t("robot_cleaning")}${left}`)}</span></div>`;
  }

  _controls(m, round = false) {
    if (this._config.show_controls === false) return "";
    // { name, entity, html }: the name of a button of the card is its option's, an extra one has its entity only.
    const list = [];
    const btn = (action, entity, icon, label, on, name) => ({ name, entity, html: this._btn(action, entity, icon, label, on, round) });
    const r = m.roles;
    if (m.pump && domainOf(r.pump) !== "binary_sensor") list.push(btn("pump", r.pump, ICONS.pump, this._t("pump"), pumpOn(m.pump), "pump"));
    const light = this._s(r.light);
    if (light && ["light", "switch", "input_boolean"].includes(domainOf(r.light))) list.push(btn("toggle", r.light, lightIcon(light), this._t("light"), isOn(light), "light"));
    const robot = m.robot && this._config.show_robot !== false ? [btn("robot", r.robot, ICONS.robot, this._t("robot"), m.robot.on, "robot")] : [];
    if (round) return [...list, ...robot].map((b) => b.html).join("");
    if (m.hp) list.push(btn("heat_pump", r.heat_pump, ICONS.heat_pump, this._t("heat_pump"), valid(m.hp) && m.hp.state !== "off", "heat_pump"));
    const cover = this._s(r.cover);
    if (cover) {
      const closed = coverInfo(cover, this._config.invert_cover).closed;
      list.push(btn("cover", r.cover, closed ? ICONS.cover : ICONS.cover_open, this._t(closed ? "open_cover" : "close_cover"), !closed, "cover"));
    }
    if (m.electro && ["switch", "input_boolean"].includes(domainOf(r.electrolyser)))
      list.push(btn("toggle", r.electrolyser, ICONS.electrolyser, this._t("electrolyser"), m.electro.state === "on", "electrolyser"));
    return this._ordered([...list, ...robot, ...this._extraControls()]).map((b) => b.html).join("");
  }

  // `controls_order`: the buttons named there first, by their option (`pump`, `light`…) or their entity, then the others
  // in their usual order.
  _ordered(list) {
    const order = this._config.controls_order;
    if (!Array.isArray(order)) return list;
    const first = order.flatMap((x) => list.find((b) => b.name === x || b.entity === x) ?? []);
    return [...new Set([...first, ...list])];
  }

  // `extra_controls`: more equipment of the pool or the spa (a second jet pump, a blower, interior and exterior
  // lights…), each a button like the others: on / off for a light, switch, fan or input_boolean, press for a button
  // or a script. Full card (and the mini card's detail view) only.
  _extraControls() {
    return this._list("extra_controls").map(({ entity, name, icon }) => {
      const s = this._s(entity);
      const d = domainOf(entity);
      const label = typeof name === "string" && name ? name : s?.attributes?.friendly_name || entity;
      const press = PRESS_DOMAINS.includes(d);
      const on = !press && isOn(s);
      return { entity, html: this._btn(press ? "press" : "toggle", entity, typeof icon === "string" && icon ? icon : extraIcon(s, d, `${label} ${entity}`), label, on, false) };
    });
  }

  // `icon`: an SVG path of the card, or an `mdi:` icon of Home Assistant.
  _icon(icon) {
    return /^[a-z]+:/i.test(icon) ? `<ha-icon class="icon" icon="${esc(icon)}"></ha-icon>` : svgIcon(icon);
  }

  _btn(action, entity, icon, label, on, round) {
    const off = !valid(this._s(entity));
    return `<button class="btn${round ? " round" : ""}${on ? " on" : ""}" data-action="${action}" data-entity="${esc(entity)}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${on ? "true" : "false"}"${off ? " disabled" : ""}>${this._icon(icon)}${round ? "" : `<span>${esc(label)}</span>`}</button>`;
  }

  // ----- Sauna -------------------------------------------------------------

  _saunaScene(m, night, image = false) {
    const banner = night !== undefined;
    const dark = (banner ? night : this._hass.themes?.darkMode) ? " dark" : "";
    const own = image && !!this._image();
    const svg = own ? this._imageSvg(150, 80) : saunaSvg({ on: m.on, heating: m.heating, level: m.level, uid: this._uid });
    return `<div class="scene sauna-scene clickable${dark}${own ? " custom" : ""}${m.heating ? " running" : ""}" role="button" tabindex="0" aria-label="${esc(m.name)}" data-entity="${esc(m.roles.heater || m.roles.temperature || "")}">${svg}</div>`;
  }

  _temp(v, unit) {
    return `${fmtNum(v, 0, this._locale())} ${unit}`;
  }

  // Under the title: the time to temperature (or the target) while it heats, the session's time left once ready.
  _saunaSub(m) {
    if (!m.online) return this._t("unavailable");
    if (m.heating) {
      if (m.readyIn !== null) return this._t("ready_in", { time: fmtHours(m.readyIn, this._locale()) });
      return m.target !== null ? this._t("heating_to", { temp: this._temp(m.target, m.unit) }) : this._t("heating");
    }
    if (m.sessionLeft !== null) return this._t("session_left", { time: fmtHours(m.sessionLeft, this._locale()) });
    return m.target !== null ? `${this._t("target")} ${this._temp(m.target, m.unit)}` : this._t("sauna");
  }

  _saunaLines(m) {
    const r = m.roles;
    const lines = [];
    const line = (cls, icon, entity, html) => {
      const click = entity ? ` clickable" role="button" tabindex="0" data-entity="${esc(entity)}` : "";
      return `<div class="line${cls ? ` ${cls}` : ""}${click}">${svgIcon(icon)}<span>${html}</span></div>`;
    };
    if (m.humidity !== null) lines.push(line("", ICONS.humidity, r.humidity, `${esc(this._t("humidity"))} <b>${esc(fmtNum(m.humidity, 0, this._locale()))} %</b>`));
    if (m.target !== null) lines.push(line("", ICONS.thermometer, r.heater, `${esc(this._t("target"))} <b>${esc(this._temp(m.target, m.unit))}</b>`));
    if (this._tempFailed.has(r.heater)) lines.push(line("crit tip-line", ICONS.alert, r.heater, esc(this._t("target_failed"))));
    if (m.heating && m.readyIn !== null) lines.push(line("warn", ICONS.timer, r.ready_time, esc(this._t("ready_in", { time: fmtHours(m.readyIn, this._locale()) }))));
    if (m.sessionLeft !== null) lines.push(line("", ICONS.timer, r.session, esc(this._t("session_left", { time: fmtHours(m.sessionLeft, this._locale()) }))));
    if (m.doorOpen) lines.push(line("crit tip-line", ICONS.door, r.door, esc(this._t("door_open"))));
    return lines;
  }

  _saunaControls(m, round = false) {
    if (this._config.show_controls === false || !m.roles.heater) return "";
    const r = m.roles;
    const list = [];
    if (m.climate && m.target !== null) {
      list.push(this._btn("temp_down", r.heater, ICONS.minus, this._t("lower_target"), false, true));
      list.push(this._btn("temp_up", r.heater, ICONS.plus, this._t("raise_target"), false, true));
    }
    list.push(this._btn(m.climate ? "heat_pump" : "toggle", r.heater, ICONS.power, this._t("heater"), m.on, round));
    return list.join("");
  }

  _saunaCard(m) {
    const c = this._config;
    const big =
      m.temp !== null
        ? `<div class="big clickable" role="button" tabindex="0" data-entity="${esc(m.roles.temperature || m.roles.heater)}" aria-label="${esc(`${this._t("temperature")} ${this._temp(m.temp, m.unit)}`)}"><span class="val">${esc(fmtNum(m.temp, 0, this._locale()))}<small>${esc(m.unit)}</small></span><span class="lbl">${esc(this._t("sauna"))}</span></div>`
        : "";
    const bar = m.on && m.target !== null ? `<div class="sbar" role="progressbar" aria-valuenow="${Math.round(m.level * 100)}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(this._t("temperature"))}"><i style="width:${(m.level * 100).toFixed(0)}%"></i></div>` : "";
    const parts = [`<div class="hero">${this._illustrated() ? "" : this._saunaScene(m, undefined, true)}<div class="info">${big}${bar}${this._saunaLines(m).join("")}</div></div>`];
    const controls = this._saunaControls(m);
    if (controls) parts.push(`<div class="controls">${controls}</div>`);
    if (m.tips.length && c.show_advice !== false) parts.push(this._advice(m));
    return `<style>${BASE_STYLE}${FULL_STYLE}${accentStyle(this._hass)}${saunaAccent(this._hass)}</style>
      <ha-card>
        ${this._header(m, this._saunaSub(m))}
        <div class="content">${parts.join("")}</div>
      </ha-card>`;
  }

  _isCollapsed(key) {
    if (this._toggled.has(key)) return this._toggled.get(key);
    const def = Array.isArray(this._config.collapsed) ? this._config.collapsed : DEFAULT_COLLAPSED;
    return def.includes(key);
  }

  _section(key, icon, title, body, extra = "") {
    const collapsed = this._isCollapsed(key);
    return `<div class="section">
        <div class="section-title toggle" role="button" tabindex="0" data-action="toggle_section" data-section="${key}" aria-expanded="${collapsed ? "false" : "true"}">${svgIcon(icon)}<span>${esc(title)}</span>${extra}${svgIcon(ICONS.chevron, "chevron")}</div>
        ${collapsed ? "" : body}
      </div>`;
  }

  _gauge(metric) {
    let [min, max] = scaleOf(metric.range, metric.v);
    const sp = metric.setpoint ?? null;
    if (sp !== null) [min, max] = [Math.min(min, sp), Math.max(max, sp)];
    const { v, unit } = this._value(metric);
    const loc = this._locale();
    const d = metric.range.digits;
    const suffix = metric.role === "ph" ? "" : ` ${metric.unit}`;
    const ideal = `${fmtNum(metric.range.ideal[0], d, loc)}–${fmtNum(metric.range.ideal[1], d, loc)}${suffix}`;
    const at = (x) => clamp(((x - min) / (max - min)) * 100, 0, 100).toFixed(2);
    const pos = metric.v === null ? null : at(metric.v);
    const label = this._t(metric.role);
    const idealText = this._t("ideal", { range: ideal });
    // The controller's setpoint: a tick on the track and "Target 820 mV" beside the ideal range.
    const target = sp === null ? "" : `${this._t("target")} ${fmtNum(sp, d, loc)}${suffix}`;
    return `<div class="gauge clickable ${metric.cls}" role="button" tabindex="0" data-entity="${esc(metric.entity)}" aria-label="${esc(`${label} ${v} ${unit}, ${idealText}${target ? `, ${target}` : ""}`)}">
        <div class="g-head">${svgIcon(METRIC_ICONS[metric.role])}<span class="g-label">${esc(label)}</span><span class="g-value">${esc(v)}${unit ? `<small>${esc(unit)}</small>` : ""}</span></div>
        <div class="g-track" style="background:${trackOf(metric.range, [min, max])}">${sp === null ? "" : `<div class="g-set" style="left:${at(sp)}%"></div>`}${pos === null ? "" : `<div class="g-mark" style="left:${pos}%"></div>`}</div>
        <div class="g-range"><span>${esc(idealText)}</span>${target ? `<span class="g-target">${esc(target)}</span>` : ""}</div>
      </div>`;
  }

  _advice(m) {
    const items = m.tips.length
      ? m.tips.map((tip) => `<div class="tip ${tip.cls}">${svgIcon(tip.cls === "crit" ? ICONS.alert : ICONS.info)}<span>${esc(this._t(tip.key))}</span></div>`)
      : [`<div class="tip ok">${svgIcon(ICONS.check)}<span>${esc(this._t("all_good"))}</span></div>`];
    const count = m.tips.length ? `<span class="count ${worst(m.tips.map((tip) => tip.cls))}">${m.tips.length}</span>` : "";
    return this._section("advice", ICONS.advice, this._t("advice"), `<div class="advice">${items.join("")}</div>`, count);
  }

  // The water of a spa against its heater's target: `gap` in °C still to gain, `ready` within 0.25 °C.
  _spaTemps(m) {
    const a = m.hp?.attributes || {};
    const unit = this._hass.config?.unit_system?.temperature || m.metrics.water_temperature?.unit || "°C";
    const f = /F/.test(unit) ? 1.8 : 1;
    const water = num(this._s(m.roles.water_temperature));
    const temp = water ?? (Number.isFinite(a.current_temperature) ? a.current_temperature : null);
    const target = Number.isFinite(a.temperature) ? a.temperature : null;
    const gap = temp !== null && target !== null ? Math.max(0, (target - temp) / f) : null;
    return { unit, f, temp, target, gap, ready: gap !== null && gap <= 0.25 };
  }

  // `availability` (YAML only): what an external heating controller tells about the spa. `true` or an object.
  _availConfig() {
    const a = this._config?.availability;
    return a === true ? {} : a && typeof a === "object" && !Array.isArray(a) ? a : null;
  }

  // The heating state (the controller's entity, else the thermostat's action), the controller's own ready time, and
  // how old its data is. Nothing is deduced beyond them: a suspension is only ever the controller's word.
  _availModel(m) {
    const c = this._availConfig();
    if (!c || m.kind !== "spa") return null;
    const map = mappingOf(c.state) || (m.roles.heat_pump ? { entity: m.roles.heat_pump } : null);
    const read = map ? readMapping(this._hass, map) : { status: "unknown" };
    const d = domainOf(map?.entity);
    let key = read.status;
    let raw = "";
    if (key === "ok") {
      key = d === "climate" && !map.attribute ? climateKeyOf(read.s) : heatKeyOf(read.value, d, c.states);
      // Neither heating nor told why: compared with the target, when both temperatures are known.
      if (key === "idle") {
        const { gap, ready } = this._spaTemps(m);
        if (gap !== null) key = ready ? "holding" : "waiting";
      }
      if (!key) {
        key = "raw";
        raw = d === "climate" && !map.attribute ? humanize(read.s.attributes.hvac_action) : this._mappedText(read, map);
      }
    }
    const zone = this._hass.config?.time_zone;
    const upMap = mappingOf(c.updated);
    const updated = upMap ? (readTime(readMapping(this._hass, upMap), upMap, zone)?.at ?? null) : null;
    const limit = Number(c.stale_after);
    const stale = updated !== null && limit > 0 && Date.now() - updated > limit * 60000;
    // An age asked for that cannot be checked: the controller's forecast is not shown as if it were fresh (#52).
    const unverified = !!upMap && limit > 0 && updated === null;
    const readyMap = mappingOf(c.ready_time);
    const readyRead = readyMap ? readMapping(this._hass, readyMap) : null;
    const label = key === "raw" ? raw : this._t({ waiting: "heat_waiting", suspended: "heat_suspended", holding: "heat_holding" }[key] || key);
    const av = { c, map, key, label, stale, unverified, upMap, updated, readyMap, readyRead, ready: readyMap && !unverified ? readTime(readyRead, readyMap, zone) : null };
    av.shift = this._forecastShift(av);
    return av;
  }

  // The value of a mapping as text: an entity's state as Home Assistant writes it, an attribute as it is.
  _mappedText({ s, value }, map) {
    if (!map.attribute) return this._stateText(s);
    if (typeof value === "boolean") return this._t(value ? "on" : "off");
    if (typeof value === "number") return `${fmtNum(value, Number.isInteger(value) ? 0 : Math.min(2, String(value).split(".")[1]?.length || 1), this._locale())}${map.unit ? ` ${map.unit}` : ""}`;
    const text = Array.isArray(value) ? value.filter((x) => typeof x !== "object").join(", ") : String(value);
    return /^[a-z0-9]+(_[a-z0-9]+)*$/.test(text) ? humanize(text) : text;
  }

  // A date and time in the user's time zone and 12 / 24 h format, its day when it is not today.
  _when(at) {
    const l = this._hass.locale || {};
    const timeZone = l.time_zone === "server" ? this._hass.config?.time_zone : undefined;
    const loc = this._locale();
    const day = (x) => new Intl.DateTimeFormat("en", { timeZone, dateStyle: "short" }).format(x);
    const time = { timeZone, hour: "2-digit", minute: "2-digit", ...({ 12: { hour12: true }, 24: { hourCycle: "h23" } }[l.time_format] || {}) };
    return new Intl.DateTimeFormat(loc, day(at) === day(Date.now()) ? time : { ...time, weekday: "short", day: "numeric", month: "short" }).format(at);
  }

  // How the controller's ready time moved since it last suspended or resumed the heating, read from the history of
  // both entities (24 h). Only for a state entity and a timestamp sensor: anything else has no comparable history.
  _forecastShift(av) {
    const { map, readyMap } = av;
    if (!map || !readyMap || av.stale || map.attribute || readyMap.attribute || domainOf(map.entity) === "climate" || domainOf(readyMap.entity) !== "sensor") return null;
    if (!Number.isFinite(av.ready?.at) || ["unknown", "unavailable"].includes(av.key) || typeof this._hass.callWS !== "function") return null;
    const now = Date.now();
    const a = this._hass.states[map.entity];
    const b = this._hass.states[readyMap.entity];
    const id = [a.entity_id, a.state, a.last_changed, b.entity_id, b.state].join("|");
    if (this._shift?.id !== id || now - this._shift.at >= HISTORY_MS) this._fetchShift(id, a, b, av.c.states, now);
    const s = this._shift?.id === id ? this._shift.value : null;
    return s && Math.abs(av.ready.at - s.before) >= 60000 ? s : null;
  }

  _fetchShift(id, a, b, states, now) {
    if (this._shiftLoading) return;
    this._shiftLoading = true;
    const d = domainOf(a.entity_id);
    Promise.resolve(
      this._hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(now - 24 * 3.6e6).toISOString(),
        end_time: new Date(now).toISOString(),
        entity_ids: [a.entity_id, b.entity_id],
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      }),
    )
      .then((res) => {
        // The live state too: the recorder may not have written it yet.
        const list = historyPoints([...(res?.[a.entity_id] || []), { state: a.state, last_changed: a.last_changed }]);
        this._shift = { id, at: now, value: forecastBefore(list, historyPoints(res?.[b.entity_id]), (s) => heatKeyOf(s, d, states) === "suspended") };
      })
      .catch(() => {
        // No history (recorder excluded…): nothing shown, tried again later.
        this._shift = { id, at: now, value: null };
      })
      .finally(() => {
        this._shiftLoading = false;
        this._lastDeps = null;
        if (this._hass) this.hass = this._hass;
      });
  }

  // The availability section, read only: the heating state and the controller's ready time as tiles, then the reason,
  // the resume conditions, the shift of the forecast and the last update as rows.
  _availability(av, m) {
    if (!av) return "";
    const loc = this._locale();
    const cls = { heating: "warn", holding: "ok", waiting: "active" }[av.key] || "idle";
    // Said to hold its temperature, with the water more than 1 °C under the target: the state is the controller's
    // word, the two temperatures are shown under it (#52).
    const { temp, target, gap, unit } = this._spaTemps(m);
    const apart = av.key === "holding" && gap > 1 ? `${this._temp(temp, unit)} / ${this._temp(target, unit)}` : "";
    const tiles = [
      av.stale
        ? this._infoTile(av.map?.entity, ICONS.thermometer, this._t("heating_state"), this._t("stale"), "warn", this._t("last_known", { state: av.label }))
        : this._infoTile(av.map?.entity, ICONS.thermometer, this._t("heating_state"), av.label, cls, apart),
    ];
    if (av.readyMap) {
      const r = av.ready;
      let value = this._t(av.readyRead.status === "unavailable" ? "unavailable" : "unknown");
      let sub = this._t(r ? "per_controller" : "not_given");
      if (av.stale) [value, sub] = [this._t("unknown"), this._t("stale")];
      else if (av.unverified) [value, sub] = [this._t("unknown"), this._t("age_unknown")];
      else if (r?.text) value = r.text;
      else if (Number.isFinite(r?.hours)) value = fmtHours(r.hours, loc);
      else if (r) {
        const left = (r.at - Date.now()) / 3.6e6;
        value = left > 0 ? `${this._when(r.at)} · ${fmtHours(left, loc)}` : this._when(r.at);
        if (left <= 0) sub = this._t("time_passed");
      }
      tiles.push(this._infoTile(av.readyMap.entity, ICONS.timer, this._t("next_available"), value, r && !av.stale ? "active" : "idle", sub));
    }
    const rows = [];
    const text = (v) => `<span class="v">${esc(v)}</span>`;
    // Why it does not heat: not while it does, nor from data too old to tell.
    if (!av.stale && !["heating", "holding", "off"].includes(av.key)) {
      for (const [k, key] of [["reason", "suspension_reason"], ["resume", "resume_when"]]) {
        const list = mappingsOf(av.c[k]);
        const titled = list.length > 1 || list.some((x) => typeof x.name === "string" && x.name);
        if (titled) rows.push(`<div class="note">${esc(this._t(key))}</div>`);
        for (const x of list) {
          const read = readMapping(this._hass, x);
          const label = !titled ? this._t(key) : typeof x.name === "string" && x.name ? x.name : read.s?.attributes?.friendly_name || x.entity;
          const icon = typeof x.icon === "string" && x.icon ? x.icon : k === "reason" ? ICONS.info : detailIcon(read.s, domainOf(x.entity));
          const value = read.status !== "ok" ? this._chip("idle", this._t(read.status)) : domainOf(x.entity) === "binary_sensor" && !x.attribute ? this._detailValue(read.s) : text(this._mappedText(read, x));
          rows.push(this._detailRow(x.entity, icon, label, value));
        }
      }
    }
    if (av.shift && av.ready.at > Date.now()) {
      const h = (av.ready.at - av.shift.before) / 3.6e6;
      const moved = `${this._when(av.shift.before)} → ${this._when(av.ready.at)} (${h < 0 ? "−" : "+"}${fmtHours(Math.abs(h), loc)})`;
      rows.push(this._detailRow(av.readyMap.entity, ICONS.timer, this._t(av.shift.suspended ? "since_suspended" : "since_resumed"), text(moved)));
    }
    if (av.upMap) rows.push(this._detailRow(av.upMap.entity, ICONS.timer, this._t("last_update"), av.updated === null ? this._chip("idle", this._t("unknown")) : text(this._when(av.updated))));
    if (av.ready && !av.stale) rows.push(`<div class="note">${esc(this._t("forecast_note"))}</div>`);
    const body = `<div class="availability controller"><div class="tiles">${tiles.join("")}</div>${rows.join("")}</div>`;
    return this._section("availability", ICONS.spa, this._t("availability"), body);
  }

  // A read-only tile: a label, a value and a line under it; a click on its label opens the entity's history.
  _infoTile(entity, icon, label, value, cls = "", sub = "") {
    return `<div class="tile ${cls}"><div class="k${entity ? " clickable" : ""}"${entity ? ` role="button" tabindex="0" data-entity="${esc(entity)}"` : ""}>${svgIcon(icon)}<span>${esc(label)}</span></div><div class="v">${esc(value)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ""}</div>`;
  }

  // The spa's heating and the cost of a bath (a spa with a heater): when it is at temperature at the rate the heater
  // warms the water (`heating_rate` in °/h, else `heater_power` kW into `volume` L, 3 kW and 1200 L by default:
  // 860 / volume × power), the energy (and the price) to bring it to its target and the energy of a bath (the
  // `bath_drop` degrees a bath loses, 1 by default, reheated), divided by the heat pump's `cop` (1: a resistance), and
  // the filtration of the day against its target.
  _spaHeatModel(m) {
    const c = this._config;
    if (m.kind !== "spa" || !m.hp || c.show_spa_heat === false) return null;
    const { unit, f, temp, target, gap, ready } = this._spaTemps(m);
    // A heater without a target (a switch, a plug) gives nothing to heat up to: no section.
    if (target === null) return null;
    const pos = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
    const volume = pos(c.volume, 1200);
    const cop = pos(c.cop, 1);
    // °C per hour; a power sensor of the heater, while it heats, gives its real power.
    const power = heating(m.hp) && num(this._s(m.roles.power)) > 500 ? num(this._s(m.roles.power)) / 1000 : pos(c.heater_power, 3);
    const rate = (pos(c.heating_rate, 0) ? Number(c.heating_rate) / f : (860 / volume) * power * cop) || null;
    const kwh = (deg) => (volume * deg) / 860 / cop;
    const on = valid(m.hp) && m.hp.state !== "off";
    const ps = this._s(c.price_entity);
    const price = ps ? num(ps) : Number.isFinite(Number(c.price)) && c.price !== "" && c.price !== undefined ? Number(c.price) : null;
    return {
      unit,
      temp,
      target,
      on,
      ready,
      readyIn: on && !ready && gap !== null && rate ? gap / rate : null,
      heatUp: gap !== null && !ready ? kwh(gap) : 0,
      bath: kwh(pos(c.bath_drop, 1) / f),
      price,
    };
  }

  // With `availability`, the time to temperature is named an estimate of the card and follows the controller: given while
  // it heats, counted from the start of the heating while it waits, none when it is suspended, unknown or out of date.
  _spaHeat(m, av = null) {
    const s = this._spaHeatModel(m);
    if (!s) return "";
    const loc = this._locale();
    const r = m.roles;
    const money = (kwh) => {
      if (s.price === null) return "";
      try {
        return new Intl.NumberFormat(loc, { style: "currency", currency: this._hass.config?.currency || "EUR" }).format(kwh * s.price);
      } catch {
        return fmtNum(kwh * s.price, 2, loc);
      }
    };
    const energy = (kwh) => [`${fmtNum(kwh, kwh < 10 ? 1 : 0, loc)} kWh`, money(kwh)].filter(Boolean).join(" · ");
    const tile = (...a) => this._infoTile(...a);
    const deg = (v) => `${fmtNum(v, 1, loc)} ${s.unit}`;
    const range = s.temp !== null && s.target !== null ? `${deg(s.temp)} → ${deg(s.target)}` : "";
    const tiles = [];
    const readyLabel = this._t(av ? "ready_estimate" : "ready_at");
    const pending = av && !av.stale && ["waiting", "idle"].includes(av.key);
    if (!s.on) tiles.push(tile(r.heat_pump, ICONS.timer, readyLabel, this._t("heater_off"), "idle", range));
    else if (s.ready) tiles.push(tile(r.heat_pump, ICONS.timer, readyLabel, this._t("at_temperature"), "ok", s.target !== null ? deg(s.target) : ""));
    else if (av && !pending && (av.stale || av.key !== "heating")) tiles.push(tile(r.heat_pump, ICONS.timer, readyLabel, this._t("no_estimate"), "idle", av.stale ? this._t("stale") : av.label));
    else if (pending) tiles.push(tile(r.heat_pump, ICONS.timer, readyLabel, fmtHours(s.readyIn, loc), "idle", this._t("once_heating")));
    else tiles.push(tile(r.heat_pump, ICONS.timer, readyLabel, s.readyIn !== null ? this._t("ready_in", { time: fmtHours(s.readyIn, loc) }) : "—", "warn", range));
    tiles.push(tile(null, ICONS.flash, this._t("heat_up"), s.heatUp > 0 ? energy(s.heatUp) : "—", s.heatUp > 0 ? "active" : "idle", s.heatUp > 0 ? this._t("to_target") : this._t("at_temperature")));
    tiles.push(tile(null, ICONS.cash, this._t("bath_cost"), energy(s.bath), "active", this._t("bath_reheat", { deg: deg(Number(this._config.bath_drop) > 0 ? Number(this._config.bath_drop) : /F/.test(s.unit) ? 1.8 : 1) })));
    const rt = this._runtime(r);
    const target = this._target(m);
    if (rt !== null || target) {
      const done = rt === null ? "—" : fmtHours(rt, loc);
      const text = target ? this._t("of_target", { done, target: fmtHours(target.hours, loc) }) : done;
      tiles.push(tile(r.filtration_time || r.pump, ICONS.pump, this._t("filtration_today"), text, rt !== null && target && rt >= target.hours ? "ok" : "active"));
    }
    return this._section("spa_heat", ICONS.heat_pump, this._t("spa_heat"), `<div class="tiles spa-heat">${tiles.join("")}</div>`);
  }

  _filtration(m) {
    const r = m.roles;
    const rows = [];
    const loc = this._locale();
    if (m.pump) {
      const on = pumpOn(m.pump);
      const cls = !valid(m.pump) ? "idle" : on ? "active" : "idle";
      const label = !valid(m.pump) ? this._t("unavailable") : this._t(on ? "filtering" : "stopped");
      rows.push(
        `<div class="row"><span class="k">${svgIcon(ICONS.pump)}${esc(this._t("pump"))}</span><span class="chip clickable ${cls}" role="button" tabindex="0" data-entity="${esc(r.pump)}"><span class="dot"></span><span class="chip-text">${esc(label)}</span></span></div>`,
      );
    }
    const speeds = speedsOf(m.pump, this._s(r.pump_speed));
    if (speeds?.options.length) {
      const off = !valid(speeds.entity);
      rows.push(
        `<div class="row"><span class="k">${svgIcon(ICONS.speed)}${esc(this._t("speed"))}</span><div class="speeds">${speeds.options
          .map(
            (o) =>
              `<button class="btn${o === speeds.current ? " on" : ""}" data-action="speed" data-entity="${esc(speeds.entity.entity_id)}" data-option="${esc(o)}" aria-pressed="${o === speeds.current ? "true" : "false"}"${off ? " disabled" : ""}><span>${esc(o)}</span></button>`,
          )
          .join("")}</div></div>`,
      );
    }
    // Instantaneous electrical consumption: the real-time power of the pool, which also confirms the pump is running.
    const sensorRow = (entity, icon, key) => {
      const s = this._s(entity);
      if (!s) return;
      const v = num(s);
      const unit = s.attributes?.unit_of_measurement || "";
      const text = !valid(s) ? this._t("unavailable") : v === null ? s.state : `${fmtNum(v, Number.isInteger(v) ? 0 : 1, loc)}${unit ? ` ${unit}` : ""}`;
      rows.push(
        `<div class="row clickable" role="button" tabindex="0" data-entity="${esc(entity)}"><span class="k">${svgIcon(icon)}${esc(this._t(key))}</span><span class="v">${esc(text)}</span></div>`,
      );
    };
    sensorRow(r.power, ICONS.flash, "power");
    const rt = this._runtime(r);
    const target = this._target(m);
    if (rt !== null || target) {
      const done = rt === null ? "—" : fmtHours(rt, loc);
      const pct = rt !== null && target ? Math.round(clamp((rt / target.hours) * 100, 0, 100)) : null;
      const text = target ? this._t("of_target", { done, target: fmtHours(target.hours, loc) }) : done;
      const entity = r.filtration_time || r.pump;
      rows.push(
        `<div class="row runtime clickable" role="button" tabindex="0" data-entity="${esc(entity)}"><span class="k">${svgIcon(ICONS.timer)}${esc(this._t("today"))}</span><span class="v">${esc(text)}</span>${
          pct === null ? "" : `<div class="bar ${pct >= 100 ? "ok" : "active"}"><div style="width:${pct}%"></div></div><span class="pct">${pct} %</span>`
        }</div>`,
      );
      if (target?.rule) rows.push(`<div class="note">${esc(this._t("target_rule"))}</div>`);
    }
    // Cumulative energy consumed by the pool.
    sensorRow(r.energy, ICONS.counter, "energy");
    if (!rows.length) return "";
    return this._section("filtration", ICONS.pump, this._t("filtration"), `<div class="filtration">${rows.join("")}</div>`);
  }

  // The pool robot: its state and the time left of its cycle (a ring when the cycle's length is known), start, pause
  // and return buttons (those the vacuum supports; on / off for a plug), its cleaning mode, filter basket and battery.
  _robotSection(m) {
    const rb = m.robot;
    if (!rb || this._config.show_robot === false) return "";
    const loc = this._locale();
    const off = rb.state === "unavailable";
    const frac = rb.left != null && rb.total ? clamp(1 - rb.left / rb.total, 0, 1) : rb.on ? null : 0;
    const C = 2 * Math.PI * 26;
    const ring = `<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle class="rt" cx="32" cy="32" r="26"/>${
      frac != null ? `<circle class="rv" cx="32" cy="32" r="26" stroke-dasharray="${(C * frac).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/>` : `<circle class="rv spin" cx="32" cy="32" r="26" stroke-dasharray="${(C * 0.25).toFixed(1)} ${C.toFixed(1)}"/>`
    }<path d="${ICONS.robot}" transform="translate(20 20)"/></svg>`;
    const title = rb.on && rb.mode?.current ? humanize(rb.mode.current) : this._t(rb.label);
    const sub = [rb.on && rb.mode?.current ? this._t("robot_cleaning") : "", rb.left != null ? this._t("time_left", { time: fmtHours(rb.left, loc) }) : ""].filter(Boolean).join(" · ");
    const act = (cmd, icon, key, enabled = true) =>
      `<button class="btn" data-action="robot_cmd" data-cmd="${cmd}" data-entity="${esc(rb.id)}"${off || !enabled ? " disabled" : ""}>${svgIcon(icon)}<span>${esc(this._t(key))}</span></button>`;
    const F = rb.features;
    let buttons = "";
    if (rb.d === "vacuum") {
      const list = [];
      if (rb.state !== "cleaning") list.push(act("start", ICONS.play, "start"));
      if (rb.state === "cleaning" && F & 4) list.push(act("pause", ICONS.pause, "pause"));
      if (rb.state === "cleaning" && !(F & 4) && F & 8) list.push(act("stop", ICONS.pause, "stop"));
      if (F & 16 && !["docked", "returning"].includes(rb.state)) list.push(act("return_to_base", ICONS.home, "return_home"));
      buttons = list.join("");
    } else buttons = act("toggle", rb.on ? ICONS.pause : ICONS.play, rb.on ? "stop" : "start");
    const head = `<div class="robot-row${rb.on ? " on" : ""}${rb.state === "error" ? " crit" : ""}"><div class="clickable" role="button" tabindex="0" data-entity="${esc(rb.id)}" aria-label="${esc(this._t("robot"))}">${ring}</div><div class="robot-info"><div class="robot-title">${esc(title)}</div>${sub ? `<div class="robot-sub">${esc(sub)}</div>` : ""}<div class="robot-btns">${buttons}</div></div></div>`;
    let modes = "";
    if (rb.mode && rb.mode.options.length >= 2) {
      const moff = !valid(this._s(rb.mode.id));
      modes = `<div class="row"><span class="k">${svgIcon(ICONS.robot)}${esc(this._t("robot_mode"))}</span><div class="speeds">${rb.mode.options
        .map((o) => `<button class="btn${o === rb.mode.current ? " on" : ""}" data-action="robot_mode" data-entity="${esc(rb.mode.id)}" data-option="${esc(o)}" aria-pressed="${o === rb.mode.current ? "true" : "false"}"${moff ? " disabled" : ""}><span>${esc(humanize(o))}</span></button>`)
        .join("")}</div></div>`;
    }
    const chips = [];
    if (rb.filterFull != null) chips.push(`<span class="chip ${rb.filterFull ? "warn" : "ok"} clickable" role="button" tabindex="0" data-entity="${esc(rb.parts.filter)}"><span class="chip-text">${esc(this._t(rb.filterFull ? "filter_full" : "filter_ok"))}</span></span>`);
    if (rb.battery != null) chips.push(`<span class="chip idle clickable" role="button" tabindex="0" data-entity="${esc(rb.parts.battery || rb.id)}"><span class="chip-text">${esc(`${this._t("battery")} ${Math.round(rb.battery)} %`)}</span></span>`);
    const body = `<div class="robot-body">${head}${modes}${chips.length ? `<div class="robot-chips">${chips.join("")}</div>` : ""}</div>`;
    return this._section("robot", ICONS.robot, this._t("robot"), body);
  }

  // The heater's target between its − and + buttons, its thermostat's limits and step kept by the action; and why a
  // change did not go through.
  _setpoint(m) {
    const r = m.roles;
    const a = m.hp?.attributes || {};
    const loc = this._locale();
    const unit = this._hass.config?.unit_system?.temperature || m.metrics.water_temperature?.unit || "°C";
    const target = Number.isFinite(a.temperature) ? `${fmtNum(a.temperature, 1, loc)} ${unit}` : "";
    const off = !valid(m.hp) || !Number.isFinite(a.temperature) || m.hp.state === "off";
    const setpoint = Number.isFinite(a.temperature)
      ? `<div class="setpoint"><button class="btn small" data-action="temp_down" data-entity="${esc(r.heat_pump)}" title="−" aria-label="${esc(this._t("lower_target"))}"${off ? " disabled" : ""}>${svgIcon(ICONS.minus)}</button><span class="v${this._pendingTemp.has(r.heat_pump) ? " pending" : ""}" title="${esc(this._t("target"))}" aria-live="polite">${esc(target)}</span><button class="btn small" data-action="temp_up" data-entity="${esc(r.heat_pump)}" title="+" aria-label="${esc(this._t("raise_target"))}"${off ? " disabled" : ""}>${svgIcon(ICONS.plus)}</button></div>`
      : "";
    const failed = this._tempFailed.has(r.heat_pump) ? `<div class="setpoint-failed" role="alert">${svgIcon(ICONS.alert)}<span>${esc(this._t("target_failed"))}</span></div>` : "";
    return setpoint + failed;
  }

  // `layout: compact`: what is looked at first, the water and the target, on one line.
  _compact() {
    return this._config.layout === "compact";
  }

  // The heater's target beside the water: its buttons, or its value alone without the controls.
  _heroTarget(m) {
    const v = m.hp?.attributes?.temperature;
    if (!Number.isFinite(v)) return "";
    const unit = this._hass.config?.unit_system?.temperature || m.metrics.water_temperature?.unit || "°C";
    const body = this._config.show_controls === false ? `<div class="setpoint"><span class="v">${esc(`${fmtNum(v, 1, this._locale())} ${unit}`)}</span></div>` : this._setpoint(m);
    return `<div class="target">${body}<span class="lbl">${esc(this._t("target"))}</span></div>`;
  }

  _equipment(m) {
    const r = m.roles;
    const tiles = [];
    const loc = this._locale();
    const tile = (entity, icon, label, value, cls = "", extra = "") =>
      `<div class="tile ${cls}"><div class="k clickable" role="button" tabindex="0" data-entity="${esc(entity)}">${svgIcon(icon)}<span>${esc(label)}</span></div><div class="v">${esc(value)}</div>${extra}</div>`;
    if (m.hp) {
      const mode = !valid(m.hp) ? this._t("unavailable") : heating(m.hp) ? this._t("heating") : m.hp.state === "off" ? this._t("off") : this._t("idle");
      const setpoint = this._setpoint(m);
      tiles.push(tile(r.heat_pump, ICONS.heat_pump, this._t("heat_pump"), mode, heating(m.hp) ? "warn" : valid(m.hp) && m.hp.state !== "off" ? "active" : "idle", setpoint));
    }
    if (m.electro) {
      const s = m.electro;
      const d = domainOf(s.entity_id);
      let value;
      if (!valid(s)) value = this._t("unavailable");
      else if (["switch", "input_boolean"].includes(d)) value = this._t(s.state === "on" ? "on" : "off");
      else {
        const v = num(s);
        const unit = s.attributes?.unit_of_measurement || "";
        value = v === null ? s.state : `${unit === "%" ? Math.round(v) : fmtNum(v, Number.isInteger(v) ? 0 : 1, loc)}${unit ? ` ${unit}` : ""}`;
      }
      tiles.push(tile(r.electrolyser, ICONS.electrolyser, this._t("electrolyser"), value, isOn(s) ? "active" : "idle"));
    }
    const cover = this._s(r.cover);
    if (cover) {
      const ci = coverInfo(cover, this._config.invert_cover);
      const value = !valid(cover) ? this._t("unavailable") : `${this._t(ci.key)}${Number.isFinite(ci.pos) && ci.pos > 0 && ci.pos < 100 ? ` · ${Math.round(ci.pos)} %` : ""}`;
      tiles.push(tile(r.cover, ci.shut ? ICONS.cover : ICONS.cover_open, this._t("cover"), value, ci.shut ? "idle" : "active"));
    }
    const light = this._s(r.light);
    if (light) tiles.push(tile(r.light, lightIcon(light), this._t("light"), !valid(light) ? this._t("unavailable") : this._t(isOn(light) ? "on" : "off"), isOn(light) ? "active" : "idle"));
    if (!tiles.length) return "";
    return this._section("equipment", ICONS.tools, this._t("equipment"), `<div class="tiles">${tiles.join("")}</div>`);
  }

  _chip(cls, text) {
    return `<span class="chip ${cls}"><span class="dot"></span><span class="chip-text">${esc(text)}</span></span>`;
  }

  // The state of an entity as text: a number with its unit, else as Home Assistant writes it.
  _stateText(s) {
    const v = Number.isFinite(Number(s.state)) ? num(s) : null;
    const unit = s.attributes?.unit_of_measurement || "";
    if (v !== null) return `${fmtNum(v, Number.isInteger(v) ? 0 : Math.min(2, String(s.state).split(".")[1]?.length || 1), this._locale())}${unit ? ` ${unit}` : ""}`;
    return typeof this._hass.formatEntityState === "function" ? this._hass.formatEntityState(s) : humanize(s.state);
  }

  // The value of a details row: a pill in its state's colour for a binary sensor, else its text.
  _detailValue(s) {
    if (domainOf(s.entity_id) !== "binary_sensor") return `<span class="v">${esc(this._stateText(s))}</span>`;
    return this._chip(binaryCls(s), typeof this._hass.formatEntityState === "function" ? this._hass.formatEntityState(s) : this._t(s.state === "on" ? "on" : "off"));
  }

  _detailRow(entity, icon, label, value) {
    return `<div class="row clickable" role="button" tabindex="0" data-entity="${esc(entity)}"><span class="k">${this._icon(icon)}<span>${esc(label)}</span></span>${value}</div>`;
  }

  // `controller_entities`: the details of an external controller (a Bayrol, a dosing station…), read only and
  // folded by default under `controller_name`: connection, flow, filtration input, dosing rates… A binary sensor is a
  // pill in its state's colour, any other entity its value; a click opens its history.
  _controllerSection() {
    const items = this._list("controller_entities");
    if (!items.length) return "";
    const rows = items.map(({ entity, name, icon }) => {
      const s = this._s(entity);
      const label = typeof name === "string" && name ? name : s?.attributes?.friendly_name || entity;
      const ic = typeof icon === "string" && icon ? icon : detailIcon(s, domainOf(entity));
      return this._detailRow(entity, ic, label, valid(s) ? this._detailValue(s) : this._chip("idle", this._t("unavailable")));
    });
    const title = typeof this._config.controller_name === "string" && this._config.controller_name.trim() ? this._config.controller_name.trim() : this._t("controller");
    return this._section("controller", ICONS.chip, title, `<div class="filtration controller">${rows.join("")}</div>`);
  }

  _render() {
    const m = this._model();
    if (m.error) return this._errorCard(m.error);
    this._m = m;
    if (m.kind === "sauna") return this._saunaCard(m);
    const c = this._config;
    const parts = [this._hero(m)];
    const controls = this._controls(m);
    const compact = this._compact();
    if (controls) parts.push(`<div class="controls${Number(c.controls_columns) === 2 || (compact && !c.controls_columns) ? " two" : ""}">${controls}</div>`);
    // The water's temperature is at the top already.
    const quality = compact && m.metrics.water_temperature ? m.quality.filter((r) => r !== "water_temperature") : m.quality;
    if (quality.length) {
      parts.push(
        `<div class="section"><div class="section-title">${svgIcon(ICONS.water)}<span>${esc(this._t("water_quality"))}</span></div><div class="gauges${compact ? " compact" : ""}">${quality.map((r) => this._gauge(m.metrics[r])).join("")}</div></div>`,
      );
    }
    if (c.show_advice !== false) parts.push(this._advice(m));
    const av = this._availModel(m);
    parts.push(this._availability(av, m));
    parts.push(this._spaHeat(m, av));
    if (c.show_filtration !== false) parts.push(this._filtration(m));
    parts.push(this._robotSection(m));
    if (c.show_equipment !== false) parts.push(this._equipment(m));
    parts.push(this._controllerSection());
    return `<style>${BASE_STYLE}${FULL_STYLE}${accentStyle(this._hass)}</style>
      <ha-card>
        ${this._header(m, this._subtitle(m))}
        <div class="content">${parts.filter(Boolean).join("")}</div>
      </ha-card>`;
  }

  // ----- Actions -----------------------------------------------------------

  _onClick(ev) {
    // The press is over: what the click changes is drawn at once (and a pending update with it).
    this._pressing = false;
    if (ev.detail === 0) this._byPointer = false;
    const path = ev.composedPath();
    const el = path.find((n) => n?.dataset && (n.dataset.action || n.dataset.entity));
    if (this._confirm) {
      const action = el?.dataset?.action;
      if (action === "confirm_ok") {
        const run = this._confirm.run;
        this._closeConfirm();
        run();
      } else if (action === "confirm_cancel" || (action === "confirm_backdrop" && path[0] === el)) this._closeConfirm();
      return;
    }
    if (!el) return;
    if (this._confirmClosedAt && Date.now() - this._confirmClosedAt < CONFIRM_GUARD_MS) return;
    ev.stopPropagation();
    const { action, entity } = el.dataset;
    const s = this._s(entity);
    if (action === "zoom") return this._toggleZoom(ev);
    if (action === "toggle_section") {
      const key = el.dataset.section;
      this._toggled = new Map(this._toggled).set(key, !this._isCollapsed(key));
      return this._update();
    }
    if (action && action !== "toggle_section" && !valid(s)) return;
    if (action === "pump") return this._togglePump(s);
    if (action === "toggle") {
      const d = domainOf(entity);
      return this._call(d === "light" ? "light" : d, isOn(s) ? "turn_off" : "turn_on", { entity_id: entity });
    }
    if (action === "speed") {
      const option = el.dataset.option;
      const run = () =>
        domainOf(entity) === "fan"
          ? this._call("fan", "set_preset_mode", { entity_id: entity, preset_mode: option })
          : this._call("select", "select_option", { entity_id: entity, option });
      // A speed select's "off" option stops the pump too: same confirmation as the pump button.
      if (isOffOption(option) && pumpOn(this._m?.pump) && heating(this._m?.hp)) return this._openConfirm({ text: this._t("confirm_pump_off"), ok: this._t("stop"), run });
      return run();
    }
    if (action === "robot") {
      if (domainOf(entity) !== "vacuum") return this._call(domainOf(entity), s.state === "on" ? "turn_off" : "turn_on", { entity_id: entity });
      const F = Number(s.attributes?.supported_features) || 0;
      if (s.state !== "cleaning") return this._call("vacuum", "start", { entity_id: entity });
      return this._call("vacuum", F & 16 ? "return_to_base" : F & 8 ? "stop" : "pause", { entity_id: entity });
    }
    if (action === "robot_cmd") {
      const cmd = el.dataset.cmd;
      if (cmd === "toggle") return this._call(domainOf(entity), s.state === "on" ? "turn_off" : "turn_on", { entity_id: entity });
      return this._call("vacuum", cmd, { entity_id: entity });
    }
    if (action === "press") {
      const d = domainOf(entity);
      return d === "script" ? this._call("script", "turn_on", { entity_id: entity }) : this._call(d, "press", { entity_id: entity });
    }
    if (action === "robot_mode") return this._call("select", "select_option", { entity_id: entity, option: el.dataset.option });
    if (action === "heat_pump") {
      const modes = s.attributes?.hvac_modes || ["off", "heat"];
      const mode = s.state === "off" ? (modes.includes("heat") ? "heat" : modes.find((x) => x !== "off") || "heat") : "off";
      return this._call("climate", "set_hvac_mode", { entity_id: entity, hvac_mode: mode });
    }
    if (action === "temp_up" || action === "temp_down") return this._stepTarget(entity, s, action === "temp_up");
    if (action === "cover") {
      const d = domainOf(entity);
      if (d === "switch" || d === "input_boolean") return this._call(d, s.state === "on" ? "turn_off" : "turn_on", { entity_id: entity });
      const closed = s.state === "closed" || s.state === "closing";
      return this._call("cover", closed ? "open_cover" : "close_cover", { entity_id: entity });
    }
    if (entity) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: entity }, bubbles: true, composed: true }));
  }

  // Pump on / off. A select pump goes to its "off" option, or back to its first speed. Stopping the pump while the
  // heat pump heats asks for a confirmation first: a heat pump needs the water flow.
  _togglePump(s) {
    const id = s.entity_id;
    const d = domainOf(id);
    const on = pumpOn(s);
    let run;
    if (d === "select") {
      const options = s.attributes?.options || [];
      const option = on ? options.find(isOffOption) : this._lastSpeed?.[id] || options.find((o) => !isOffOption(o));
      if (!option) return;
      if (on) this._lastSpeed = { ...this._lastSpeed, [id]: s.state };
      run = () => this._call("select", "select_option", { entity_id: id, option });
    } else run = () => this._call(d, on ? "turn_off" : "turn_on", { entity_id: id });
    if (on && heating(this._m?.hp)) return this._openConfirm({ text: this._t("confirm_pump_off"), ok: this._t("stop"), run });
    return run();
  }

  _openConfirm(confirm) {
    this._confirm = confirm;
    window.addEventListener("keydown", this._onKey);
    this._update();
  }

  _closeConfirm() {
    this._confirm = null;
    this._confirmClosedAt = Date.now();
    window.removeEventListener("keydown", this._onKey);
    this._update();
  }

  _confirmHtml() {
    const c = this._confirm;
    return `<div class="backdrop" data-action="confirm_backdrop"><div class="modal" role="alertdialog" aria-modal="true" aria-label="${esc(c.text)}">
        <div class="msg">${esc(c.text)}</div>
        <div class="modal-actions"><button class="btn" data-action="confirm_cancel"><span>${esc(this._t("cancel"))}</span></button><button class="btn on" data-action="confirm_ok"><span>${esc(c.ok)}</span></button></div>
      </div></div>`;
  }

  _toggleZoom() {}
}

export const METRIC_ICONS = {
  water_temperature: ICONS.water_temp,
  air_temperature: ICONS.air,
  ph: ICONS.ph,
  orp: ICONS.orp,
  chlorine: ICONS.chlorine,
  salt: ICONS.salt,
  tds: ICONS.tds,
};
export const lightIcon = (s) => (isOn(s) ? ICONS.light_on : ICONS.light);
// Extra controls pressed rather than switched.
export const PRESS_DOMAINS = ["button", "input_button", "script"];
// The icon of an extra control without `icon`: a light's bulb, a fan for a blower, the pump for jets, else power.
export const extraIcon = (s, d, text) => {
  if (d === "light") return lightIcon(s);
  const n = norm(text);
  if (d === "fan" || /blow|souffl|gebl(a|ä)se|soplador|soffiante|air/.test(n)) return ICONS.fan;
  if (/jet|pump|pompe|pumpe|bomba|pompa|massage/.test(n)) return ICONS.pump;
  if (/light|lumi|lamp|licht|luz|led/.test(n)) return lightIcon(s);
  return PRESS_DOMAINS.includes(d) ? ICONS.play : ICONS.power;
};
// The icon of a controller detail without `icon`, from its device class.
export const detailIcon = (s, d) => {
  const dc = s?.attributes?.device_class;
  if (dc === "connectivity") return ICONS.link;
  if (["problem", "safety", "tamper", "gas", "smoke", "moisture"].includes(dc)) return ICONS.alert;
  if (["running", "moving", "power"].includes(dc) && d === "binary_sensor") return ICONS.pump;
  if (dc === "volume_flow_rate" || dc === "water" || dc === "volume") return ICONS.water;
  if (dc === "duration" || dc === "timestamp") return ICONS.timer;
  if (dc === "power" || dc === "current" || dc === "voltage") return ICONS.flash;
  if (dc === "energy") return ICONS.counter;
  if (dc === "temperature") return ICONS.thermometer;
  if (dc === "ph") return ICONS.ph;
  return ICONS.info;
};
// A binary sensor's colour: an alert when a problem is on or a connection lost, the accent while something runs.
export const binaryCls = (s) => {
  const dc = s.attributes?.device_class;
  const on = s.state === "on";
  if (["problem", "safety", "tamper", "gas", "smoke", "moisture", "battery", "carbon_monoxide"].includes(dc)) return on ? "crit" : "ok";
  if (dc === "connectivity") return on ? "ok" : "crit";
  return on ? "active" : "idle";
};
// The sauna's accent: the heater's warm orange instead of the water's blue.
export const saunaAccent = (hass) => `:host { --pc-accent: ${hass?.themes?.darkMode ? "#ff922b" : "#e8590c"}; }`;
export const accentStyle = (hass) => `:host { --pc-accent: ${hass?.themes?.darkMode ? "#4fc3f7" : "#0277bd"}; }`;

// The mini card is the full card drawn compact: its detail button (top right, `zoom: false` removes it) switches it
// to the full card's content and back, and a click anywhere else on the page brings the compact view back.
export class PoolMiniCard extends PoolCard {
  // The sauna's mini card: its temperature and humidity, the door alert, and round buttons (target, heater).
  _saunaMini(m) {
    const loc = this._locale();
    const pills = [];
    if (m.temp !== null)
      pills.push(
        `<span class="pill clickable ${m.cls}" role="button" tabindex="0" data-entity="${esc(m.roles.temperature || m.roles.heater)}" title="${esc(this._t("temperature"))}"><span class="dot"></span><span class="v">${esc(this._temp(m.temp, m.unit))}</span></span>`,
      );
    if (m.humidity !== null)
      pills.push(
        `<span class="pill clickable" role="button" tabindex="0" data-entity="${esc(m.roles.humidity)}" title="${esc(this._t("humidity"))}">${svgIcon(ICONS.humidity)}<span class="v">${esc(fmtNum(m.humidity, 0, loc))} %</span></span>`,
      );
    const banner = this._illustrated();
    const lines = [];
    if (!banner) lines.push(`<div class="line ${m.heating ? "warn" : m.ready ? "active" : "idle"}">${svgIcon(ICONS.timer)}<span>${esc(this._saunaSub(m))}</span></div>`);
    if (m.doorOpen) lines.push(`<div class="line tip-line crit">${svgIcon(ICONS.door)}<span>${esc(this._t("door_open"))}</span></div>`);
    const controls = this._saunaControls(m, true);
    return `<style>${BASE_STYLE}${MINI_STYLE}${accentStyle(this._hass)}${saunaAccent(this._hass)}</style>
      <ha-card>
        ${this._header(m, banner ? this._saunaSub(m) : "")}
        <div class="content">
          ${banner ? "" : this._saunaScene(m)}
          <div class="info">
            ${pills.length ? `<div class="pills">${pills.join("")}</div>` : ""}
            ${lines.join("")}
          </div>
          ${controls ? `<div class="controls">${controls}</div>` : ""}
        </div>
      </ha-card>`;
  }

  constructor() {
    super();
    this._onUnzoom = (ev) => {
      if (this._zoomed && isOutside(this, ev)) this._setZoom(false);
    };
  }

  static getConfigElement() {
    return document.createElement("pool-mini-card-editor");
  }

  connectedCallback() {
    super.connectedCallback();
    (this._onUnzoomWatch ??= watchOutside(this, (ev) => this._onUnzoom(ev))).on();
    // Back on the page after leaving it: rendered again in its default state.
    this._update?.();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._onUnzoomWatch?.off();
    // Left (another dashboard view, a conditional card hidden): back to the default state, so that the card does
    // not come back unfolded or with its popup open.
    this._zoomed = false;
  }

  getCardSize() {
    return this._zoomed ? super.getCardSize() : 3;
  }

  getGridOptions() {
    return { ...(this._zoomed ? super.getGridOptions() : { columns: 6, min_columns: 6 }), rows: "auto" };
  }

  _zoomButton() {
    if (this._config.zoom === false) return "";
    const label = esc(this._t(this._zoomed ? "zoom_out" : "zoom_in"));
    return `<button class="zoom" data-action="zoom" title="${label}" aria-label="${label}" aria-expanded="${this._zoomed ? "true" : "false"}">${svgIcon(this._zoomed ? ICONS.collapse : ICONS.expand)}</button>`;
  }

  _setZoom(on) {
    this._zoomed = on;
    this._update();
    this.dispatchEvent(new CustomEvent("iron-resize", { bubbles: true, composed: true }));
  }

  _toggleZoom(ev) {
    this._setZoom(!this._zoomed);
    if (ev?.detail === 0) this.shadowRoot.querySelector(".zoom")?.focus({ preventScroll: true });
  }

  _render() {
    if (this._zoomed) return super._render();
    const m = this._model();
    if (m.error) return this._errorCard(m.error);
    this._m = m;
    if (m.kind === "sauna") return this._saunaMini(m);
    const pills = [...m.quality]
      .slice(0, 4)
      .map((r) => {
        const x = m.metrics[r];
        const { v, unit } = this._value(x);
        const k = r === "water_temperature" ? "" : `<span class="k">${esc(this._t(`${r}_short`))}</span>`;
        return `<span class="pill clickable ${x.cls}" role="button" tabindex="0" data-entity="${esc(x.entity)}" title="${esc(this._t(r))}"><span class="dot"></span>${k}<span class="v">${esc(v)}${unit ? ` ${esc(unit)}` : ""}</span></span>`;
      })
      .join("");
    const lines = [];
    const banner = this._illustrated();
    // With the banner, the filtration state is its subtitle.
    if (m.pump && !banner) {
      const on = pumpOn(m.pump);
      lines.push(`<div class="line ${on ? "active" : "idle"}">${svgIcon(ICONS.pump)}<span>${esc(this._subtitle(m))}</span></div>`);
    }
    lines.push(this._robotLine(m));
    const tip = m.tips[0];
    if (tip) lines.push(`<div class="line tip-line ${tip.cls}">${svgIcon(tip.cls === "crit" ? ICONS.alert : ICONS.info)}<span>${esc(this._t(tip.key))}</span></div>`);
    const controls = this._controls(m, true);
    return `<style>${BASE_STYLE}${MINI_STYLE}${accentStyle(this._hass)}</style>
      <ha-card>
        ${this._header(m, banner && m.pump ? this._subtitle(m) : "")}
        <div class="content">
          ${banner ? "" : this._sceneHtml(m)}
          <div class="info">
            ${pills ? `<div class="pills">${pills}</div>` : ""}
            ${lines.join("")}
          </div>
          ${controls ? `<div class="controls">${controls}</div>` : ""}
        </div>
      </ha-card>`;
  }
}
