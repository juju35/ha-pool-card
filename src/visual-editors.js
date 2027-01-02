// ---------------------------------------------------------------------------
// Visual editors (ha-form)
// ---------------------------------------------------------------------------
import { LANGUAGES } from "./core.js";
import { lang, t } from "./helpers.js";
import { DEFAULT_COLLAPSED, METRIC_ROLES, ROLES, SECTIONS } from "./entity-roles-discovery.js";
import { SAUNA_DOMAINS, SAUNA_ROLES } from "./sauna.js";

export const ENTITY_DOMAINS = {
  water_temperature: ["sensor"],
  air_temperature: ["sensor"],
  ph: ["sensor"],
  orp: ["sensor"],
  ph_setpoint: ["sensor", "number", "input_number"],
  orp_setpoint: ["sensor", "number", "input_number"],
  chlorine: ["sensor"],
  salt: ["sensor"],
  tds: ["sensor"],
  pump: ["switch", "select", "fan", "input_boolean", "binary_sensor"],
  pump_speed: ["select"],
  filtration_time: ["sensor"],
  filtration_target: ["sensor"],
  heat_pump: ["climate"],
  electrolyser: ["switch", "input_boolean", "sensor", "number", "select"],
  light: ["light", "switch", "input_boolean"],
  cover: ["cover", "switch", "input_boolean"],
  robot: ["vacuum", "switch", "input_boolean"],
  power: ["sensor"],
  energy: ["sensor"],
};

// Options with a helper text under their field.
export const HELPERS = { device: "device_helper", zoom: "zoom_helper", invert_cover: "invert_cover_helper", image: "image_helper", controller_name: "controller_name_helper" };

export class PoolEditorBase extends HTMLElement {
  static get toggles() {
    return [];
  }

  static extraFields() {
    return [];
  }

  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _schema() {
    const tr = (k) => t(this._hass, this._config, k);
    return [
      { name: "device", selector: { device: {} } },
      { name: "title", selector: { text: {} } },
      { name: "kind", selector: { select: { mode: "dropdown", options: ["auto", "pool", "spa", "sauna"].map((v) => ({ value: v, label: tr(`kind_${v}`) })) } } },
      {
        type: "expandable",
        name: "",
        flatten: true,
        title: tr("entities"),
        icon: "mdi:format-list-bulleted",
        schema: ROLES.map((name) => ({ name, selector: { entity: { domain: ENTITY_DOMAINS[name] } } })),
      },
      {
        type: "expandable",
        name: "",
        flatten: true,
        title: tr("sauna"),
        icon: "mdi:fire",
        schema: [
          ...SAUNA_ROLES.map((name) => ({ name, selector: { entity: { domain: SAUNA_DOMAINS[name] } } })),
          { name: "target_temperature", selector: { number: { min: 40, max: 120, step: 1, mode: "box" } } },
        ],
      },
      ...this.constructor.extraFields(tr),
      { type: "grid", name: "", schema: this.constructor.toggles.map(([name]) => ({ name, selector: { boolean: {} } })) },
      {
        name: "language",
        selector: { select: { mode: "dropdown", options: [{ value: "", label: tr("lang_auto") }, ...LANGUAGES.map(([value, label]) => ({ value, label }))] } },
      },
    ];
  }

  _label(name) {
    const m = /^(.*)_(min|max)$/.exec(name);
    if (m && METRIC_ROLES.includes(m[1])) return `${t(this._hass, this._config, m[1])} · ${t(this._hass, this._config, m[2])}`;
    return t(this._hass, this._config, name);
  }

  _render() {
    if (!this._hass || !this._config) return;
    const toggles = this.constructor.toggles;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const config = { ...ev.detail.value };
        const defaults = { ...Object.fromEntries(toggles), kind: "auto", illustration_theme: "auto", layout: "default", controls_columns: "auto", collapsed: DEFAULT_COLLAPSED };
        for (let [k, v] of Object.entries(config)) {
          // Keep the YAML minimal: drop empty values and options left at their default.
          if (v && typeof v === "object" && !Array.isArray(v)) {
            v = config[k] = { ...v };
            for (const [sk, sv] of Object.entries(v)) if (sv === "" || sv === undefined || sv === null) delete v[sk];
            if (!Object.keys(v).length) delete config[k];
          } else if (v === "" || v === undefined || v === null || (k in defaults && JSON.stringify(v) === JSON.stringify(defaults[k]))) delete config[k];
        }
        this._config = config;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    const data = { kind: "auto", illustration_theme: "auto", layout: "default", collapsed: DEFAULT_COLLAPSED, ...this._config, controls_columns: Number(this._config.controls_columns) === 2 ? "2" : "auto" };
    for (const f of this.constructor.extraFields(() => "")) if (f.type === "expandable" && f.name) data[f.name] = { ...data[f.name] };
    for (const [name, def] of toggles) if (data[name] === undefined) data[name] = def;
    this._form.hass = this._hass;
    if (this._dataFor !== this._config) {
      this._dataFor = this._config;
      this._form.data = data;
    }
    // The schema carries translated titles and choices: it is set again when they change too, e.g. once the language's
    // translations have loaded after a first render in English, with new label and helper functions so that the field
    // names and helpers are translated again as well.
    const schema = this._schema();
    const schemaKey = JSON.stringify([lang(this._hass, this._config), schema]);
    if (schemaKey !== this._schemaKey) {
      this._schemaKey = schemaKey;
      this._form.computeLabel = (s) => this._label(s.name);
      this._form.computeHelper = (s) => (HELPERS[s.name] ? t(this._hass, this._config, HELPERS[s.name]) : undefined);
      this._form.schema = schema;
    }
  }
}

export class PoolCardEditor extends PoolEditorBase {
  static get toggles() {
    return [
      ["illustration", true],
      ["animations", true],
      ["show_title", true],
      ["show_subtitle", true],
      ["show_controls", true],
      ["show_advice", true],
      ["show_spa_heat", true],
      ["show_filtration", true],
      ["show_equipment", true],
      ["show_robot", true],
      ["invert_cover", false],
    ];
  }

  static extraFields(tr) {
    return [
      { name: "image", selector: { text: {} } },
      { name: "illustration_theme", selector: { select: { mode: "dropdown", options: ["auto", "day", "night"].map((v) => ({ value: v, label: tr(`theme_${v}`) })) } } },
      { name: "layout", selector: { select: { mode: "dropdown", options: ["default", "compact"].map((v) => ({ value: v, label: tr(`layout_${v}`) })) } } },
      { name: "controls_columns", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: tr("columns_auto") }, { value: "2", label: "2" }] } } },
      { name: "filtration_hours", selector: { number: { min: 0, max: 24, step: 0.5, mode: "box", unit_of_measurement: "h" } } },
      {
        type: "expandable",
        name: "",
        flatten: true,
        title: tr("spa_heat"),
        icon: "mdi:hot-tub",
        schema: [
          { name: "volume", selector: { number: { min: 100, max: 10000, step: 50, mode: "box", unit_of_measurement: "L" } } },
          { name: "heater_power", selector: { number: { min: 0.5, max: 20, step: 0.5, mode: "box", unit_of_measurement: "kW" } } },
          { name: "heating_rate", selector: { number: { min: 0.1, max: 10, step: 0.1, mode: "box" } } },
          { name: "cop", selector: { number: { min: 1, max: 8, step: 0.1, mode: "box" } } },
          { name: "bath_drop", selector: { number: { min: 0.1, max: 10, step: 0.1, mode: "box" } } },
          { name: "price", selector: { number: { min: 0, step: "any", mode: "box" } } },
          { name: "price_entity", selector: { entity: { domain: ["sensor", "input_number"] } } },
        ],
      },
      { name: "controller_name", selector: { text: {} } },
      {
        name: "collapsed",
        selector: { select: { multiple: true, mode: "list", options: SECTIONS.map((value) => ({ value, label: tr(value) })) } },
      },
      {
        type: "expandable",
        name: "ranges",
        title: tr("ranges"),
        icon: "mdi:tune-vertical",
        schema: METRIC_ROLES.flatMap((r) => ["min", "max"].map((b) => ({ name: `${r}_${b}`, selector: { number: { mode: "box", step: "any" } } }))),
      },
    ];
  }
}

// The detailed view of the mini card draws the full card: its editor offers the full card's options (sections,
// folded sections, ranges, filtration target), and the zoom button.
export class PoolMiniCardEditor extends PoolCardEditor {
  static get toggles() {
    return [...PoolCardEditor.toggles, ["zoom", true]];
  }
}
