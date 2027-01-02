# ha-pool-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-pool-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-pool-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-pool-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-pool-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-pool-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-pool-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-pool-card)](https://github.com/juju35/ha-pool-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-pool-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/icon.svg" alt="Pool Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-pool-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/iopool.png" alt="iopool" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/esphome.png" alt="ESPHome" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/screenlogic.png" alt="Pentair ScreenLogic" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/intellicenter.png" alt="Pentair IntelliCenter" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/omnilogic.png" alt="Hayward OmniLogic" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/iaqualink.png" alt="Jandy iAquaLink" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/mydolphin_plus.png" alt="Maytronics Dolphin" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/huum.png" alt="Huum" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/harvia.png" alt="Harvia" width="64">
</p>

Lovelace cards for Home Assistant to keep an eye on a **swimming pool** or a **spa**: water quality at a glance with colored gauges and their ideal ranges (pH, ORP, free chlorine, salt, TDS, water temperature), advice when a value drifts (pH too high, chlorine too low…), an animated scene of the pool, the filtration state and its time of the day, and buttons for the pump, the lighting, the heat pump and the cover.

The cards work on top of the integrations you already use — [iopool](https://github.com/mguyard/hass-iopool), Blue Riiot / Blue Connect, [ESPHome](https://www.home-assistant.io/integrations/esphome/), [Pentair ScreenLogic](https://www.home-assistant.io/integrations/screenlogic/), [Pentair IntelliCenter](https://github.com/jlvaillant/intellicenter), [Hayward OmniLogic](https://www.home-assistant.io/integrations/omnilogic/), [Jandy iAquaLink](https://www.home-assistant.io/integrations/iaqualink/)… Pick the device of your probe: its sensors and equipment are **discovered automatically** from the Home Assistant registries, whatever your language or entity ids, and any entity can be set or replaced one by one (a Shelly switch for the pump, a template sensor for the salt…).

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-pool-card&category=plugin)

| Pool | Spa |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card.png" alt="pool card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-spa.png" alt="spa card" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card.png" alt="pool mini card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-spa.png" alt="spa mini card" width="400"> |

## Features

- Two cards: a full **Pool Card** (`custom:pool-card`) and a compact **Pool Mini Card** (`custom:pool-mini-card`), for a pool, a spa or a sauna (`kind`, guessed from the name)
- Illustrated header (90 px on both cards): the pool seen from above on its lawn, the title and subtitle on the grass at its left, a strip of coping stones along the bottom; it switches to night with a dark Home Assistant theme, day with a light one (`illustration_theme` forces day or night), and `illustration: false` brings back the classic header with the scene next to the big value
- Animated scene of the pool (or of the round spa) on its deck: the water ripples and a current crosses it while the pump filters, bubbles rise in a spa, the heat pump spins its fan and its flame flickers while it heats, the underwater light glows in its color, the roller cover unrolls and rolls back; the water turns teal on a critical value and green when the disinfection is too low (see [Animations](#animations))
- Header icon (pool or spa) in a round badge colored with the state (red or amber when the water needs care, blue while the filtration, the heating, the cover or the light is on, grey at rest), and a status pill on the title line: **Water OK**, **Check the water**, **Action needed**; its dot blinks while something runs
- **Your own picture** (`image`, used only with `illustration: false`): a picture of your pool, spa or hot tub (`/local/…` or a URL) in place of the drawn scene next to the big value (full card and the mini card's detail view), whole and standing on the bottom edge — a transparent PNG works with light and dark themes. With the illustrated header it is ignored: the banner keeps its drawn scene
- Big water temperature with the air temperature, heating and cover state next to the scene
- Colored gauges for water temperature, pH, ORP, free chlorine, salt and TDS: the ideal range in green, a warning margin in orange, critical beyond it in red (cold water in blue), the value marked on it, the ideal range written under it; all ranges configurable (`ranges`), in the unit of each sensor (°C or °F, g/L or ppm). The **setpoints of a chemistry controller** (`ph_setpoint`, `orp_setpoint`: a Bayrol, a dosing station…) add a tick on the gauge and *Target 820 mV* beside the ideal range
- Advice for every value out of its range (pH too high: add pH minus…) and for equipment running without water flow (heat pump heating or electrolyser on while the pump is stopped)
- Filtration: pump state, speed buttons (select or fan presets), time filtered today against a daily target (the `filtration_hours` option, iopool's recommendation, or the classic rule *water temperature ÷ 2*), from a sensor or computed from the pump's history
- Electrical consumption (`power`, `energy`): the real-time power of the pool (which also confirms the filtration is running) and the cumulative energy, shown in the filtration section, discovered from the device or set one by one
- **Pool robot**: the robot crawls along the floor of the pool in the scene while it cleans, a dotted trail behind it; a *Robot* button starts it and sends it back; its section shows its state or cleaning mode, the time left of its cycle (a ring filling up when the cycle's length is known), Start / Pause / Return (those the robot supports), its cleaning modes as buttons, its filter basket and battery. A `vacuum` entity (MyDolphin Plus, Maytronics One, iAqualink Robots…) or a plug powering the robot in its automation mode, found on the pool's device or as the pool robot of its own, or set with `robot`
- **Spa heating and the cost of a bath** (a spa with a heater): when it is at temperature at the heater's rate (`heater_power` into `volume`, or `heating_rate`; a power sensor while it heats), the energy and the price (`price` or `price_entity`) of the heat-up to the target and of a bath (the `bath_drop` degrees it loses, reheated; `cop` for a heat pump), and the filtration of the day
- **Spa availability under an external controller** (`availability`, YAML only): what the heating is doing (*Heating*, *Waiting*, *Suspended*, *Holding temperature*), why it is suspended and when it resumes, and the **controller's own** next availability, named as such and never as a guarantee; the card's *Ready in* becomes *Ready (card estimate)* and is held while the controller suspends the heating, is unknown or out of date. Read only (see [Spa availability](#spa-availability))
- **Sauna**: a heater (`climate`, or a `switch` / smart plug with `target_temperature`) with its temperature, humidity, door, time to temperature and session, found on a device named like a sauna or made by a sauna maker (Huum, Harvia, Tylö…) or set with `kind: sauna`. A wooden cabin in the header: the fire burns in the heater while it is on, the stones glow and steam rises while it heats; *Heating*, *Ready* or *Door open* in the pill, *Ready in 18 min* or the session's time left under the title, a progress bar to the target, target − / + and heater buttons, an alert when the door is open while it heats
- **Controller details** (`controller_entities`, YAML only): a folded section named after your controller (`controller_name`) listing its read-only entities — connection, flow, filtration input, dosing rates… — a binary sensor as a pill in its state's colour (a lost connection or a problem in red), any other entity as its value; a click opens its history
- Control buttons for the pump, the light, the heat pump, the cover, the electrolyser and the robot, plus **extra controls** of your own (`extra_controls`, YAML only: a second jet pump, a blower, interior and exterior lights…); heat pump target with − / + buttons (quick taps add up: the new target shows at once and a single command goes out 0.6 s after the last tap, a warning if it is not applied); stopping the pump while the heat pump heats (pump button, or the *off* option of its speed select) asks for a confirmation (popup at the top of the card, **Cancel** focused)
- Collapsible sections (advice, filtration, robot, equipment, controller; equipment and controller folded by default), folded back by a click anywhere else on the page
- Detail button on the mini card (top right): it switches the mini card to the full card's content and back; a click anywhere outside the card brings the compact view back
- Click any value to open its Home Assistant history (more-info dialog); buttons disabled while their entity is unavailable
- Visual editor in the dashboard UI for both cards (no YAML needed)
- Light and dark mode, English, French, German, Spanish, Serbian (Cyrillic and Latin), Italian, Dutch, European Portuguese, Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek
- Single file, no external dependency, the scene is drawn by the card itself

## Supported integrations

The card reads standard Home Assistant entities: any integration exposing them works. Those below are the usual ones; their entities are found from the device when you pick it.

| Integration | Devices | What the cards show |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/iopool.png" alt="" width="16"> [iopool](https://github.com/mguyard/hass-iopool) (custom) | iopool ECO probe | Water temperature, pH, ORP, **filtration recommendation** (target of the day), filtration state (its *Filtration* binary sensor: the time of the day is computed from its history) |
| Blue Riiot / Blue Connect — through [BlueRiiot2MQTT](https://github.com/LordMike/MBW.BlueRiiot2MQTT) or an <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/esphome.png" alt="" width="16"> [ESPHome BLE bridge](https://github.com/alexdelprete/ha-esphome-blueconnect) | Blue Connect, Blue Connect Go | Water temperature, pH, ORP, salinity |
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/esphome.png" alt="" width="16"> [ESPHome](https://www.home-assistant.io/integrations/esphome/) (core) | DIY probes and controllers (Atlas Scientific, DFRobot…), spa controllers | Any sensor, switch, select, climate, light and cover, recognized from their names (`ph`, `orp`, `chlorine`, `salt`, `tds`, `pump`, `light`…) |
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/screenlogic.png" alt="" width="16"> [Pentair ScreenLogic](https://www.home-assistant.io/integrations/screenlogic/) (core) | ScreenLogic, IntelliChem, IntelliChlor, IntelliFlo | Air temperature, pH, ORP and salt (IntelliChem and IntelliChlor sensors, filed as diagnostic but found all the same), pool / spa heaters (climate; their current temperature is the water temperature), lights. The filter pump runs with the *Pool* circuit: set that switch as `pump` |
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/intellicenter.png" alt="" width="16"> [Pentair IntelliCenter](https://github.com/jlvaillant/intellicenter) (custom) | IntelliCenter | Water and air temperature, heaters, pump state (binary sensor; set the *Pool* body switch as `pump` to command it), lights, pH, ORP, salt |
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/omnilogic.png" alt="" width="16"> [Hayward OmniLogic](https://www.home-assistant.io/integrations/omnilogic/) (core) | OmniLogic, OmniHub | Water and air temperature, pH, ORP, salt level, filter pump (switch), chlorinator output (electrolyser) |
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/iaqualink.png" alt="" width="16"> [Jandy iAquaLink](https://www.home-assistant.io/integrations/iaqualink/) (core) | iAquaLink | Pool / spa heaters (climate), water and air temperature, pump and aux switches, lights |
| [SmartTub](https://www.home-assistant.io/integrations/smarttub/) (core) | Hot tubs with a SmartTub module | The heater (`climate`: target, water temperature, *heating* or *idle*), pumps and jets, lights. It gives no suspension, reason or ready time: map those of your controller in [`availability`](#spa-availability) |
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/huum.png" alt="" width="16"> [Huum](https://www.home-assistant.io/integrations/huum/) (core) | Huum Drop, Steamer and Hive saunas | The sauna's heater (`climate`: on / off, target, its current temperature), its door, humidity and light |
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/harvia.png" alt="" width="16"> [Harvia Sauna](https://github.com/WiesiDeluxe/ha-harvia-sauna) (custom) | Harvia Xenio WiFi, Fenix (MyHarvia) | The heater (`climate` or `switch`), temperature and humidity, door, the session's time left |
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/mydolphin_plus.png" alt="" width="16"> [MyDolphin Plus](https://github.com/sh00t2kill/dolphin-robot), [Maytronics One](https://github.com/Jycreyn/maytronics-one-ha), <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/images/iaqualink.png" alt="" width="16"> [iAqualink Robots](https://github.com/galletn/iaqualink) (custom) | Maytronics Dolphin, Zodiac / Polaris robots | The pool robot (`vacuum`): its state, start, pause and return, the time left of its cycle, its cleaning mode, its filter basket |
| Any other | Shelly / Sonoff switches, `history_stats`, template sensors, helpers | Set each entity in the options: pump, speed, heat pump, electrolyser, light, cover, sensors |

How the card recognizes each entity is detailed in [How it works](#how-it-works).

## Prerequisites

Home Assistant 2024.8 or later, with the pool's sensors available as entities (see [Supported integrations](#supported-integrations)). The filtration time computed from the pump's history needs the pump to be recorded (the default).

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-pool-card&category=plugin)

Then click **Install**, and reload your browser when the Marketplace asks you to.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-pool-card` — Type: **Dashboard**
3. Open **Pool Card** and click **Install**
4. Clear your browser cache and refresh

The Marketplace adds the resource `/local/community/ha-pool-card/pool-card.js` for you.

### Manual

1. Download `pool-card.js` and the `pool-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-pool-card/releases/latest)
2. Copy them all to `/config/www/` (without the translation files, the cards show in English)
3. Go to **Settings → Dashboards → ⋮ → Resources** → Add resource:
   - URL: `/local/pool-card.js`
   - Type: **JavaScript Module**
4. Clear your browser cache and refresh
<!-- ha-marketplace:exclude-end -->

## Configuration

### Card types

| Card | Type |
|---|---|
| Pool Card | `custom:pool-card` |
| Pool Mini Card | `custom:pool-mini-card` |

### Visual editor

Edit a dashboard, click **Add card** and search for **Pool Card** or **Pool Mini Card**. The device with the most water quality sensors is preselected; pick another one, set the entities the device does not have under **Entities** (the pump of another brand, the heat pump, the cover…), the ideal ranges, the daily filtration target, the sections and the language. The preview updates live, and options left at their default are kept out of the generated YAML.

### Minimal

```yaml
type: custom:pool-card
```

```yaml
type: custom:pool-mini-card
```

Without any option, the card takes the device with the most water quality sensors.

### Full options

```yaml
type: custom:pool-card
device: Pool
title: Pool
kind: pool
# Entities: each one replaces what the device gives (or completes it)
water_temperature: sensor.pool_temperature
air_temperature: sensor.outdoor_temperature
ph: sensor.pool_ph
orp: sensor.pool_orp
chlorine: sensor.pool_free_chlorine
salt: sensor.pool_salt
tds: sensor.pool_tds
pump: switch.filtration_pump
pump_speed: select.pump_speed
filtration_time: sensor.filtration_today
filtration_target: sensor.pool_filtration_recommendation
heat_pump: climate.pool_heat_pump
electrolyser: switch.pool_electrolyser
light: light.pool_light
cover: cover.pool_cover
filtration_hours: 10
ranges:
  ph_min: 7.0
  ph_max: 7.4
  orp_min: 700
  orp_max: 780
  chlorine_min: 1
  chlorine_max: 2
  salt_min: 4
  salt_max: 6
  water_temperature_min: 26
  water_temperature_max: 29
illustration: true
illustration_theme: auto
show_title: true
show_subtitle: true
show_controls: true
show_advice: true
show_spa_heat: true
show_filtration: true
show_equipment: true
collapsed:
  - equipment
language: fr
```

A spa run by one integration (SmartTub here) with its water chemistry measured by an external controller (Bayrol): a picture of its own next to the big value (classic header), the controller's setpoints under the gauges, its details in a section of their own, and the extra jets, blower and lights:

```yaml
type: custom:pool-card
title: Hot tub
kind: spa
illustration: false
image: /local/hot-tub.png
water_temperature: sensor.hot_tub_water_temperature
heat_pump: climate.hot_tub
pump: switch.hot_tub_circulation_pump
light: light.hot_tub_interior_light
ph: sensor.bayrol_ph
orp: sensor.bayrol_redox
ph_setpoint: number.bayrol_ph_setpoint
orp_setpoint: number.bayrol_redox_setpoint
controller_name: Bayrol controller
controller_entities:
  - entity: binary_sensor.bayrol_connection
    name: Connection
  - entity: binary_sensor.bayrol_flow
    name: Flow
  - binary_sensor.bayrol_filtration_input
  - entity: sensor.bayrol_ph_minus_dosing
    name: pH-minus dosing
    icon: mdi:beaker-minus
extra_controls:
  - entity: switch.hot_tub_jets_1
    name: Jets 1
  - entity: switch.hot_tub_jets_2
    name: Jets 2
  - entity: switch.hot_tub_blower
    name: Blower
  - entity: light.hot_tub_exterior_light
    name: Exterior light
```

```yaml
type: custom:pool-mini-card
device: Garden spa
kind: spa
show_controls: true
zoom: true
```

A sauna: its device is enough (Huum, Harvia…), or its entities one by one — here a heater on a smart plug:

```yaml
type: custom:pool-card
kind: sauna
title: Sauna
heater: switch.sauna_heater
temperature: sensor.sauna_temperature
humidity: sensor.sauna_humidity
door: binary_sensor.sauna_door
session: timer.sauna_session
target_temperature: 85
```

### Options reference

| Option | Card | Default | Description |
|---|---|---|---|
| `device` | both | Device with the most water sensors | Device of the pool (its name as shown in Home Assistant, or its device id, set by the visual editor): its sensors and equipment are discovered |
| `title` | both | Device name | Card title |
| `kind` | both | `auto` | `pool`, `spa`, `sauna` or `auto` (a spa when the name says *spa*, *jacuzzi*, *hot tub*…; a sauna when the device's name says *sauna* in any language, or its maker is Huum, Harvia or Tylö): the scene, the icon, the default temperature range; a sauna has its own layout (see [Sauna](#sauna)) |
| `water_temperature` | both | Discovered | Water temperature sensor (else the heat pump's current temperature) |
| `air_temperature` | both | Discovered | Air temperature sensor |
| `ph`, `orp`, `chlorine`, `salt`, `tds` | both | Discovered | Water quality sensors (`chlorine` in mg/L or ppm, or in mV for probes that report it so; `salt` in g/L or ppm) |
| `ph_setpoint`, `orp_setpoint` | both | — | The pH and ORP setpoints of a chemistry controller (a `sensor`, `number` or `input_number`, in the unit of the measure): a tick on the gauge and *Target 7.2* / *Target 820 mV* beside the ideal range, which stays as it is. Never discovered |
| `pump` | both | Discovered | Filtration pump: `switch`, `input_boolean`, `fan` (its preset modes are the speeds), `select` (its options are the speeds, its *off* option stops it) or `binary_sensor` (state only) |
| `pump_speed` | both | Discovered | Speed `select` of the pump |
| `filtration_time` | both | Discovered | Time filtered today (in min, h or s: a `history_stats` sensor, a controller's counter…); without it, computed from the pump's history |
| `filtration_target` | both | Discovered | Daily filtration target (iopool's *Filtration recommendation*) |
| `filtration_hours` | both | — | Daily filtration target in hours, instead of the sensor or of *water temperature ÷ 2* (pool only) |
| `heat_pump` | both | Discovered | Heat pump or heater (`climate`): on / off, target with − / +, heating animation |
| `electrolyser` | both | Discovered | Salt electrolyser: a `switch` (on / off button) or a production `sensor` (in %) |
| `light` | both | Discovered | Pool light (`light` or `switch`): button, glow in the scene in the light's color |
| `cover` | both | Discovered | Pool cover: a `cover` (open / close button, drawn at its position, animated while it moves) or a `switch` / `input_boolean` (on = covering the pool, off = rolled back; see `invert_cover` for a relay wired the other way round) |
| `robot` | both | Discovered | Pool robot: a `vacuum` (start, pause, return; its device's time left, cycle time, cleaning mode select, filter and battery), or a `switch` / `input_boolean` powering it (on / off). Discovered on the pool's device, else the one `vacuum` from a pool robot integration or named like one (*Dolphin*, *Polaris*, *pool*…); `false` for none |
| `heater` | both | Discovered | **Sauna** heater: a `climate` (on / off, target with − / +, its current temperature when there is no `temperature` sensor) or a `switch` / `input_boolean` (a smart plug: on / off, the target in `target_temperature`) |
| `temperature`, `humidity` | both | Discovered | **Sauna** temperature and humidity sensors |
| `door` | both | Discovered | **Sauna** door (`binary_sensor`): an alert when it is open while the sauna heats |
| `ready_time` | both | Discovered | **Sauna** time to temperature (a `sensor` in min, h or s): *Ready in 18 min* while it heats |
| `session` | both | Discovered | **Sauna** session: a `timer` or a `sensor` of its time left (min, h or s), shown once the sauna is ready |
| `target_temperature` | both | — | **Sauna** target in the unit of its sensor, for a heater on a `switch` (a `climate` gives its own) |
| `invert_cover` | both | `false` | Invert the `switch` / `input_boolean` cover: `on` becomes rolled back and `off` covering the pool (for a relay wired the other way round). No effect on a real `cover` entity |
| `power` | both | Discovered | Instantaneous electrical power of the pool (a `sensor` in W or kW): its real-time consumption, shown in the filtration section (also confirms the pump is running) |
| `energy` | both | Discovered | Cumulative energy of the pool (a `sensor` in Wh, kWh or MWh): its total consumption, shown in the filtration section |
| `ranges` | both | See below | Ideal ranges: `<measure>_min` and `<measure>_max` for `water_temperature`, `ph`, `orp`, `chlorine`, `salt` and `tds`, in the unit of the sensor |
| `illustration` | both | `true` | Illustrated header: the pool seen from above on its lawn, with the coping stones at the bottom (90 px, also on the mini card). `false` keeps the classic header, the scene next to the big value |
| `animations` | both | `true` | The animations and the transitions: `false` stops everything that moves in this card, as the reduced motion setting of the system does for all of them |
| `image` | both | — | Your own picture (`/local/hot-tub.png`, a URL), **used only with `illustration: false`**: it takes the place of the drawn scene next to the big value (full card and the mini card's detail view; the compact mini card keeps its small drawing). Fitted whole (its aspect ratio kept) and standing on the bottom edge; a transparent PNG works with light and dark themes. With the illustrated header (the default) it is ignored and the banner keeps its drawn scene |
| `illustration_theme` | both | `auto` | `auto` (follows the Home Assistant theme: night with a dark theme, day with a light theme), `day` or `night` |
| `show_title` | both | `true` | Show the title in the header |
| `show_subtitle` | both | `true` | Show the subtitle (filtration state and time of the day) |
| `show_controls` | both | `true` | Control buttons (pump, light, heat pump, cover, electrolyser; pump and light on the mini card) |
| `show_advice` | both | `true` | Advice section |
| `show_spa_heat` | both | `true` | Spa only: the *Heating & bath* section (time to temperature, heat-up and bath cost, filtration today), shown when the heater has a target temperature |
| `volume` | both | `1200` | Spa: water volume in litres |
| `heater_power` | both | `3` | Spa: the heater's power in kW (a power sensor of the device wins while it heats) |
| `heating_rate` | both | — | Spa: degrees gained per hour, measured on your spa, instead of the power and the volume |
| `cop` | both | `1` | Spa: the heat pump's coefficient of performance (1 for a resistance heater): the electricity is the heat divided by it |
| `bath_drop` | both | `1` | Spa: degrees a bath loses (cover off, bathers), reheated: the energy of a bath |
| `price` / `price_entity` | both | — | Spa: electricity price per kWh, a number or a sensor, for the heat-up and bath costs (in Home Assistant's currency) |
| `availability` | both | — | **YAML only.** Spa: the *Availability* section, `true` (the state of the heater alone) or an object mapping the entities of an external heating controller (see [Spa availability](#spa-availability)) |
| `show_filtration` | both | `true` | Filtration section |
| `show_equipment` | both | `true` | Equipment section |
| `show_robot` | both | `true` | The robot: its section, its button and its drawing in the scene |
| `controller_name` | both | *Controller* | Title of the controller details section |
| `controller_entities` | both | — | **YAML only.** The read-only entities of an external controller (connection, flow, filtration input, dosing rates…), in a section of their own folded by default: each an entity id, or `entity` with an optional `name` and `icon` (`mdi:…`). A binary sensor is a pill in its state's colour (red for a problem on or a lost connection, green when connected, the accent while it runs), any other entity its value with its unit; a click opens its history |
| `extra_controls` | both | — | **YAML only.** More equipment buttons after the others, in the same style (full card and the mini card's detail view): each an entity id, or `entity` with an optional `name` and `icon` (`mdi:…`). A `light`, `switch`, `fan` or `input_boolean` is switched on and off (lit in the accent colour while on); a `button`, `input_button` or `script` is pressed. Without `icon`: a bulb for a light, a fan for a blower, a pump for jets, else a power icon |
| `controls_order` | both | — | **YAML only.** Order of the buttons, the card's and the extra ones together (full card and the mini card's detail view): `pump`, `light`, `heat_pump`, `cover`, `electrolyser`, `robot`, or an entity id of `extra_controls`. A button left out comes after, in its usual place; one that is not shown is skipped |
| `layout` | both | `default` | `compact` (a pool or a spa, full card and the mini card's detail view): the water and the heater's target with its − / + buttons on one line, no gauge repeating the water's temperature, pH and ORP with their range and their target on lines of their own, and the buttons two by two unless `controls_columns` says otherwise |
| `controls_columns` | both | `auto` | `2` lays the buttons out two by two at any width of the card (full card and the mini card's detail view), a last button alone as wide as the two; `auto` fills each line |
| `collapsed` | both | `[equipment, controller]` | Sections folded by default, among `advice`, `availability`, `spa_heat`, `filtration`, `robot`, `equipment` and `controller` (`[]` to unfold everything). Click a section title (or Tab to it and press Enter or Space) to fold or unfold it |
| `zoom` | mini | `true` | Detail button at the top right of the mini card: it shows the full card's content (with the same options, so `show_advice`, `show_filtration`, `show_equipment` and `collapsed` can be set on the mini card too, in YAML or in its visual editor) and switches back; a click outside the card also brings the compact view back. `false` removes the button |
| `language` | both | Auto | Force language: `fr`, `en`, `de`, `es`, `sr`, `sr-Latn`, `it`, `nl`, `pt`, `pl`, `ro`, `da`, `sv`, `bg`, `ru`, `uk`, `hu`, `sk`, `cs`, `sl`, `lv` or `el` (auto-detects from HA settings) |

### Spa availability

For a spa whose heating is run by an external controller (a tariff or solar automation, a home energy manager…). Everything is optional; what is not mapped is not shown:

```yaml
type: custom:pool-card
kind: spa
heat_pump: climate.hot_tub
availability:
  state: sensor.spa_controller_state
  states:
    boost: heating
    peak_tariff: suspended
  reason:
    entity: sensor.spa_controller_state
    attribute: reason
  resume:
    - entity: binary_sensor.off_peak
      name: Off-peak tariff
    - entity: sensor.available_power
      name: Available power
  ready_time: sensor.spa_ready_at
  updated: sensor.spa_controller_last_update
  stale_after: 15
```

| Key | Description |
|---|---|
| `state` | The heating state. By default the heater's (`heat_pump`), from its `hvac_action` alone: heating; idle is *Holding temperature* at the target (within 0.25 °C) and *Waiting* below it; no action reported is *Unknown*. A thermostat never says *Suspended*: only a controller does. When it says *Holding temperature* with the water more than 1 °C under the target, its word is kept and both temperatures are shown under it |
| `states` | What the controller's own values mean: each one to `heating`, `waiting`, `suspended`, `holding`, `idle` or `off` (quote `"on"` and `"off"`). Usual words (*heating*, *waiting*, *paused*, *suspended*, *holding*…) are known; any other value is shown as it is, without an estimate |
| `reason`, `resume` | Why the heating is suspended and what it waits for: one entity or a list. Shown while it does not heat |
| `ready_time` | The next availability **given by the controller**: a timestamp sensor, an `input_datetime`, or a duration with its unit (d, h, min or s). A date and time without an offset is in Home Assistant's time zone; a clock time without a day is shown as it is; a number without a unit is *Unknown* |
| `updated`, `stale_after` | The time of the controller's last update (a timestamp), and the minutes after which its data is *Out of date*. Without a timestamp nothing is called out of date: a state that has not changed can still be right. With both set, a timestamp that is missing or cannot be read hides the controller's next availability: *Unknown*, *Data of unknown age* |

Each of `state`, `reason`, `resume`, `ready_time` and `updated` is an entity id, or `entity` with an optional `attribute` (and its `unit`): an attribute is unknown while its entity is, even if it keeps an old value. `reason` and `resume` also take a `name` and an `icon`. A SmartTub spa fault can be a reason: `entity: binary_sensor.hot_tub_error`, `attribute: error_title`.

- The card's own estimate stays in *Heating & bath*, as *Ready (card estimate)*: a time while the spa heats, the length of the heat-up (*Once heating starts*) while it waits, *No estimate* when the heating is suspended, holding, unknown or out of date.
- When `state` is an entity's state and `ready_time` a timestamp sensor, both recorded, the section also shows how the controller's time moved since the last suspension or resumption (24 h of history). The card's own estimate is not recorded, so it has no such line.

### Default ideal ranges

| Measure | Ideal | Warning margin (beyond: critical) |
|---|---|---|
| Water temperature, pool | 24–30 °C | 3 °C above (below: cold, in blue) |
| Water temperature, spa | 36–39 °C | 1 °C above, critical above 40 °C (below: cold, in blue) |
| pH | 7.2–7.6 | 0.2 (critical outside 7.0–7.8) |
| ORP | 650–800 mV | 50 mV (critical below 600 mV) |
| Free chlorine, pool | 1–3 mg/L | 0.5 below, 2 above (critical above 5 mg/L) |
| Free chlorine, spa | 3–5 mg/L | 1 below, 5 above (critical above 10 mg/L) |
| Salt, in g/L | 3–5 g/L | 0.5 below, 1 above |
| Salt, in ppm | 2700–3400 ppm | 400 below, 600 above |
| TDS | 0–1500 ppm (salt pool: its salt + 1500 ppm) | 500 ppm |

These follow the CDC (free chlorine at least 1 ppm in a pool and 3 ppm in a hot tub, pH 7.0–7.8), the CDC Model Aquatic Health Code (ORP 600–900 mV, chlorine 10 ppm at most), the WHO (ORP around 720 mV) and the US hot tub limit of 40 °C (104 °F). The salt range depends on the electrolyser: a sensor in ppm (Pentair, Hayward and Jandy controllers) gets the 2700–3400 ppm of their cells, one in g/L the 3–5 g/L of most European ones. The TDS of a salt pool includes its salt, so its ideal maximum is the salt level plus 1500 ppm (3000 ppm assumed with an electrolyser and no salt sensor).

Temperatures in °F are converted. Set your own ideal ranges with `ranges` (or **Ideal ranges** in the visual editor), for instance the salt range of your electrolyser's manual.

## Screenshots

### Animations

The scene animates to match what the pool is doing and settles back to a still picture once nothing runs. Each state plays its own animation, and every one of them honours `prefers-reduced-motion`.

While the pump filters, the water ripples and the return jets push a current across the pool (the status dot blinks):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/filtering.gif" alt="filtering animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/filtering-dark.gif" alt="filtering animation dark" width="400"> |

While the heat pump heats, its fan spins, its flame flickers and the water glows warm:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/heating.gif" alt="heating animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/heating-dark.gif" alt="heating animation dark" width="400"> |

With the light on, the underwater light glows and pulses in its color:

| Dark | Light |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/light.gif" alt="light animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/light-light.gif" alt="light animation light" width="400"> |

The roller cover unrolls over the pool while it closes, and rolls back while it opens (drawn at its position otherwise):

| | Closing | Opening |
|---|---|---|
| Light | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/cover-closing.gif" alt="cover closing animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/cover-opening-light.gif" alt="cover opening animation light" width="400"> |
| Dark | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/cover-closing-dark.gif" alt="cover closing animation dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/cover-opening.gif" alt="cover opening animation dark" width="400"> |

While the pool robot cleans, it crawls along the floor of the pool, a dotted trail behind it:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/robot.gif" alt="pool robot animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/robot-dark.gif" alt="pool robot animation dark" width="400"> |

While the sauna heats, the fire burns in its heater, the stones glow and steam rises from them:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/sauna.gif" alt="sauna heating animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/sauna-dark.gif" alt="sauna heating animation dark" width="400"> |

In a spa with its pump on, bubbles rise everywhere:

| Dark | Light |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/spa-jets.gif" alt="spa jets animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/spa-jets-light.gif" alt="spa jets animation light" width="400"> |

### Pool

Pool measured by an iopool probe, with its pump, speed select, heat pump, electrolyser, light and cover set in the options — the pH is a little high, so the status asks to check the water and the advice says what to do:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card.png" alt="card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-dark.png" alt="card dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card.png" alt="mini card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-dark.png" alt="mini card dark" width="400"> |

Mini card zoomed in with its detail button (top right, click it again or anywhere outside the card to go back):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-zoom.png" alt="mini card zoomed in" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-zoom-dark.png" alt="mini card zoomed in dark" width="400"> |

A pool that needs care: the ORP is far too low (the water turns green), the salt is low, the pump is stopped and the cover half closed; equipment section unfolded:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-problems.png" alt="card with problems" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-problems-dark.png" alt="card with problems dark" width="400"> |

Equipment section unfolded, advice and filtration folded (chevron to the right when folded, down when unfolded):

| Dark | Light |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-equipment.png" alt="equipment" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-equipment-light.png" alt="equipment light" width="400"> |

The pool robot cleaning (`robot: vacuum.pool_robot`): its cycle two-fifths done, its cleaning mode, the time left, its filter basket, and Pause / Return:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-robot.png" alt="pool robot" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-robot-dark.png" alt="pool robot dark" width="400"> |

On the mini card, a line while it cleans and a round button to start it or send it back:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-robot.png" alt="pool robot on the mini card" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-robot-dark.png" alt="pool robot on the mini card dark" width="380"> |

Stopping the pump while the heat pump heats asks first, in a popup at the top of the card:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-confirm.png" alt="confirmation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-confirm-dark.png" alt="confirmation dark" width="400"> |

Narrow cards on a phone: the full card at 6 of 12 columns of a Sections view (238 px), the gauges and tiles in one column, and the mini card at 170 px, its buttons under the values and its scene giving way:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-narrow.png" alt="narrow card" width="200"> <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-narrow.png" alt="narrow mini card" width="150"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-narrow-dark.png" alt="narrow card dark" width="200"> <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-narrow-dark.png" alt="narrow mini card dark" width="150"> |

### Spa

Spa built with ESPHome, every entity found from its device (temperature, pH, free chlorine, TDS, pump, heater, light); the filtration time of the day is computed from the pump's history, and the TDS calls for a partial water change:

| | Card | Mini card |
|---|---|---|
| Dark | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-spa.png" alt="spa card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-spa.png" alt="spa mini card" width="400"> |
| Light | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-spa-light.png" alt="spa card light" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-spa-light.png" alt="spa mini card light" width="400"> |

Warming up after a refill (34.5 °C for 38 °C, a 1500 L spa, electricity at 0.25 €/kWh): when it will be at temperature, the energy and the price of the heat-up and of a bath:

| Dark | Light |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-spa-heating.png" alt="spa heating card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-spa-heating-light.png" alt="spa heating card light" width="400"> |

### Hot tub with a picture of its own and a chemistry controller

A hot tub (SmartTub style) with its chemistry measured by an external controller (Bayrol style), with the classic header: its own picture in place of the scene next to the big value (`image` with `illustration: false`), the controller's pH and ORP setpoints under the gauges, the controller's details unfolded, and extra controls for the second jet pump, the blower and the exterior light:

| | Card | Mini card |
|---|---|---|
| Light | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-hot-tub.png" alt="hot tub card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-hot-tub.png" alt="hot tub mini card" width="400"> |
| Dark | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-hot-tub-dark.png" alt="hot tub card dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-hot-tub-dark.png" alt="hot tub mini card dark" width="400"> |

The buttons that go together side by side, whatever the width of the card:

```yaml
controls_columns: 2
controls_order:
  - light
  - light.hot_tub_exterior_light
  - switch.hot_tub_jets_1
  - switch.hot_tub_jets_2
  - pump
  - switch.hot_tub_blower
```

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-controls.png" alt="hot tub buttons two by two" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-controls-dark.png" alt="hot tub buttons two by two dark" width="380"> |

### Hot tub under an external heating controller

The heating suspended by the controller: its reason, what it waits for, the controller's ready time and last update; the card's own estimate is held:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-availability.png" alt="spa availability card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-availability-dark.png" alt="spa availability card dark" width="400"> |

### Sauna

A Huum sauna found from its device: heating to 85 °C, 64 °C now and ready in 18 min, its humidity, target − / + and heater buttons; its mini card once ready, 42 min left of the session:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-sauna.png" alt="sauna card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-sauna-dark.png" alt="sauna card dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-sauna.png" alt="sauna mini card" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/mini-card-sauna-dark.png" alt="sauna mini card dark" width="380"> |

The door left open while it heats: *Door open* in red, and the advice to close it:

| Dark | Light |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-sauna-door.png" alt="sauna door open" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-pool-card/main/screenshots/card-sauna-door-light.png" alt="sauna door open light" width="400"> |

## How it works

With a `device`, the card goes through the entities of that device in the Home Assistant entity registry and gives each one a role from its domain, device class, unit and names (entity id, translation key, names; the English names of the integrations, and a few French, German and Spanish words for ESPHome and template entities):

| Role | Recognized as |
|---|---|
| `water_temperature` / `air_temperature` | A `temperature` sensor; *air*, *outdoor*, *ambient*… in its name for the air; one named *water* / *pool* first; set points, *desired* temperatures and the controller's own (*internal*, *cpu*, *solar*…) left out |
| `ph` | Device class `ph`, or *ph* as a word in its name, without a unit or in pH |
| `orp` | *orp*, *redox*, *red_ox* (in mV), or any other sensor in mV |
| `chlorine`, `salt`, `tds` | *salt* / *sel* / *salinity* (in g/L, ppm or mg/L, checked before the chlorine: *Chlorinator salt* is salt), *chlor* (in mg/L, ppm or mV), *tds* (in ppm or mg/L) in the name. Set points, supply and tank levels, dosing states and volumes, alarms are never a measure |
| `filtration_time` / `filtration_target` | A *filtration* sensor in min, h or s; *recommendation* / *target* for the target |
| `pump`, `pump_speed` | A switch, fan, select or binary sensor named *pump*, *pompe*, *filtration* — not a heat pump, a dosing (pH, chlorine, acid) pump, a booster or a cleaner; a switch first, a binary sensor (state only) last; a select named *speed* for the speed |
| `heat_pump`, `light`, `cover` | The `climate`, `light` and `cover` entities (and switches named *light*, or a switch named *cover* / *volet* / *roller* for a cover driven by a switch) |
| `electrolyser` | A switch named *electrolyser* / *chlorinator* (not *superchlorinate*), or a *chlorinator* / *production* sensor in % |
| `robot` | A `vacuum`, or a switch named *robot*, *cleaner*, *nettoyeur*, *Dolphin*, *Polaris*…; else, off the pool's device, the `vacuum` of a pool robot integration or named like one. On the robot's device: a time sensor named *time left* / *remaining* (time left), *cycle time* (length of the cycle), a *mode* select, a *filter* binary sensor or sensor (full when on, or *full*, *clogged*…), a battery |
| `power` / `energy` | A sensor of device class `power` (or in W / kW) for the instantaneous power, `energy` (or in Wh / kWh / MWh) for the cumulative energy |

Configuration, disabled and hidden entities are left out, and so are diagnostic ones except water measures (ScreenLogic files its chemistry sensors there). Any role set in the options replaces the discovered one, so the card also works with no device at all, entity by entity.

The **status** is the worst level of the water quality gauges (a cold water counts as in range) and of the advice. The **filtration time of the day** comes from the `filtration_time` sensor, or else from the pump's history since midnight (read with the `history/history_during_period` websocket command at most every 5 minutes and whenever the pump changes state, the time since added while it runs). The **target** is `filtration_hours`, else the `filtration_target` sensor, else, for a pool, half the water temperature in °C (27 °C → 13.5 h, rounded to the degree).

## Development

```bash
npm install
npm run build        # bundles src/pool-card.js into dist/pool-card.js (+ one translation file per language)
npm run check        # builds and checks the card (run in CI)
npm test             # unit tests (node --test)
npm run screenshots  # renders the cards (and one GIF per animated state, needs ffmpeg) with mock data into screenshots/
```

The source is split into ES modules under `src/` (entry `src/index.js`); `npm run build` assembles them (`scripts/bundle.mjs`) into the single file the Marketplace serves.

`dist/` is not committed: `npm run build` creates it locally, CI builds it on every push, and the release workflow attaches the built files to the release, which is where the Marketplace installs it from. The screenshots are rendered by the **Screenshots** workflow on pull requests and committed to the pull request's branch.

### Releasing

1. Bump `version` in `package.json` (and `package-lock.json`, with `npm install`)
2. Add a `## <version>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-pool-card/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds the card, creates the tag and the GitHub release with the changelog section as notes, and attaches `pool-card.js` and its translation files

## Translations

The cards auto-detect the language from your Home Assistant settings. Currently supported:

| Language | Code |
|---|---|
| English | `en` |
| Français | `fr` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (European; also used for `pt-BR`) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Contributions for additional languages are welcome!

## Credits

iopool, Blue Riiot / Blue Connect, Pentair, ScreenLogic, IntelliCenter, Hayward, OmniLogic, Jandy and iAquaLink are trademarks of their respective owners. This project is not affiliated with any of them. Icons from [Material Design Icons](https://pictogrammers.com/library/mdi/).

The advice is general guidance for the usual chlorine and salt pools: always follow the instructions of your equipment and products.

## License

[MIT](https://github.com/juju35/ha-pool-card/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
