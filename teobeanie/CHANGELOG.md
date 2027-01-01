# Changelog

## Unreleased

- **New package `stuck-sensor` 1.0.0: a chat message when a device hangs.** A smart meter's
  reader can keep sending its last values: nothing is unavailable, but nothing changes
  either. Give an instance a few sensors of the device that never stand still for long;
  when none has changed for `stuckAfterMin` (default 30) one message says so, and one more
  when they change again. The card and the daily summary show it in between.
- **water-meter 1.2.0: a shower's gas is no longer told as 0.000 m³ when the gas meter did
  not move.** With `hotWater` given, the boiler vouches that gas was burned, so the summary
  says the gas is not known and leaves its cost out.

## 0.8.11

- **The HTML sanitizer in the panel's rule editor is updated**: `dompurify` 3.5.2, which fixes
  GHSA-hrxw-jjj6-2g2j. The editor library asks for an older version, so Teobeanie now sets this one
  itself. Nothing changes in how the editor behaves.

## 0.8.10 — security updates of the web server libraries

- **The libraries that serve the panel and the MCP endpoint are updated**: `hono` 4.13.28
  and `@hono/node-server` 2.1.13. They fix published security problems, among them
  GHSA-fchq-xxfc-3c5m (`hono`), and GHSA-rmxm-3fg6-px4f, GHSA-jpvv-r467-5p4w and
  GHSA-qv5m-9pm6-hqp3 (`@hono/node-server`). The panel's build tools are updated too.
  Nothing changes in how Teobeanie behaves.

## 0.8.9 — shadow first is optional

- **A behaviour taken from shadow to active acts on what it already decided.** A rule
  remembered the answers it gave in shadow as if it had acted on them. Made active while
  its answer still stood (a sensor light, with someone in the room), it saw nothing new
  and switched nothing: the light stayed off, and the rule then took it for switched off
  by hand. An answer given in shadow is now journaled as not sent (`DesiredChanged` with
  `shadow: true`); once active, the rule sends it, or leaves the entity alone when it
  already is there. Answers given in shadow before this version carry no such mark: such
  an instance acts from its next new answer (a sensor light: the next visit after the
  room has been empty for the run-on).
- **Shadow first is optional.** `instance_mode` makes an instance active when its specs
  pass; it no longer waits for a shadow decision within the last 24 hours. The answer
  still says when it last decided in shadow. `instance_upsert` can add an instance as
  active at once, after the same specs check, and names the revision to roll back to.
  A failing spec still needs the owner's `override_reason`, journaled. The agent skills
  keep shadow as the default, and leave skipping it to the owner.

## 0.8.8 — no more stalls during a burst of activity

- **Teobeanie no longer freezes for seconds at a time.** The timeline of service calls
  (the panel's call history) was brought up to date by reading the whole call history,
  every 2 seconds and again after every journal write. With a few months of history that took most of a second
  each time, and during a burst (a button press that sends a notice, sets a helper and
  flashes a lamp) it added up to ten seconds and more in which Teobeanie did nothing else:
  Home Assistant's answers, the heuristics' timers and the Telegram chat all waited. Calls
  Home Assistant had run at once were reported as timed out and sent again, a lamp's
  one-second flash lasted five, and Telegram connections could fail with `ETIMEDOUT`. The
  timeline now reads only the calls added since it last looked. The add-on log now warns
  `event loop blocked for about N ms` when Teobeanie is held up for a second or more.
- **An own call that timed out is still Teobeanie's.** When Home Assistant's answer to a
  call did not come within 10 seconds, Teobeanie gave up on it and forgot it had made it.
  Home Assistant had usually run the call anyway, and its event, seen a few seconds later,
  was reported as "Supervisor (a system user) called … Another automation may be working
  against Teobeanie". A call that got no answer (a timeout, a dropped connection) is now
  matched to its event for up to a minute. A call Home Assistant refused is not.
- **…and it is done, not failed.** The same calls were reported as "failed: HA command
  call_service timed out (also after a retry)", and sent a second time, although Home
  Assistant had run them. When the call's event shows that Home Assistant ran it, the call
  now counts as done (the add-on log says its answer did not come) and is not sent again.
  A call Home Assistant answered with an error is still a failure.

## 0.8.7 — no false "another automation" alarm; a switch-off stands

- **Teobeanie's own call is recognised when it is seen late.** A service call was matched
  to the request that made it for 5 seconds only. With Home Assistant busy, or Teobeanie
  itself, the call could be seen later than that and was reported as "Supervisor (a system
  user) called … Another automation may be working against Teobeanie", although the
  journal attributed it to the instance. A request now matches for as long as Home
  Assistant has not answered it, up to a minute.

- **climate-guard 1.3.0: a person's switch-off stands.** A unit someone switches off
  (from the app, a remote, another automation, or `/warm <room> stop`) is no longer
  started again at once because the room is above `startCoolAbove` or below
  `startHeatBelow`: no start for `userOffHours` (new, default 3 h), or until someone
  switches it on. Setpoints and the longest run still apply meanwhile; the guard's own
  switch-offs (the longest run, a wish going back to off) do not count;
  `userOffHours: 0` keeps the old behaviour. A house that installed the starter package
  keeps its copy: install this one in its place to get it.

## 0.8.6 — what own solar use saved

- **The energy ledger values the solar the house used itself.** Each hour's solar less
  that hour's export is own use. `solar.selfSaving` is the import it saved, at the hour's
  import price with the supplier's markup; `solar.selfOverExport` is what that earned over
  feeding the same kWh in (under net metering, the markup alone). Neither is part of the
  total: that import was never bought. The Energy tab shows it for today and under each
  day, week, month and year, with the period's average import and export price; the daily
  summary has a line for it; the MCP `energy` tool gives `solar_self_used` and
  `import_eur_per_kwh` / `export_eur_per_kwh` on every row. Every closed day is closed
  again once, in the background, to get the new figures.

## 0.8.5 — a failed send says why

- **The log says why a send failed.** A failed Telegram poll, notice or voice answer, a
  speech-to-text call and a model call used to say only `fetch failed`. They now add the
  reason behind it (DNS, a connection timeout, a reset, each address tried), and so does
  the notice that a notice could not be sent. A bot token never appears in it. Nothing
  else changes: what is retried, and when, stays as it was.

## 0.8.4 — a time of day in a command; the garage by voice; the heat pump at current prices

- **The heat pump comparison is at current prices.** The "Heat pump instead of gas?" band
  and the MCP `energy` view `seasons` put both routes at the last 7 closed days' prices,
  and say which, so the figure no longer reads as last year's market. The prices of the
  time stay in `ledger.heat` and in the MCP's `at_past_prices`. Nothing is closed again.

- **A command argument can be a time of day** (`kind: "time"` in `commandSchema`, with
  `or` for words it may be instead): the voice lane asks the model for `HH:MM`, works
  from the house's current time for "in forty minutes", and writes it as the chat would.
  `normalizeHhMm` reads what people type ("9:15", "09.15").
- **garage-door 1.1.0: open and close are typed commands**, so `voice.json` can list them.
  Keep-open stays a typed-in command.
- **sensor-light 1.1.0: `colors` name the colour a light comes on in**, at every level, so
  a colour another instance left in the bulb is gone at the next switch-on. A light
  already on keeps the one it has.

## 0.8.3 — a CCTV tab

- **CCTV tab.** With Frigate installed, the panel shows each camera now (refreshed while
  the tab is open, click to enlarge) and the episodes Frigate recorded, newest first and
  grouped by day, each playable in place; filter by camera, page back with "Older
  episodes". Teobeanie finds the Frigate add-on itself; the new option `frigate_url`
  points it elsewhere. Read-only: the browser talks only to Teobeanie.
- **water-meter 1.1.0: the shower summary tells the gas too** ("64 L water and 0.200 m³
  gas, €0.32 (water €… at €…/m³, gas €… at €…/m³)"), only what is known, never a `?`;
  a gas price that is briefly unavailable keeps the last one read.

## 0.8.2 — upgrading a package

- **`package_install` upgrades.** An installed starter package the add-on ships a newer
  version of (`upstream` in `package_list`) is replaced with it in one revision, the lock
  updated. One the house changed is replaced only with `replace_modified`.
- **A package whose files are exactly the add-on's version is that version**, however the
  files got there: no longer "modified", and the lock records it.

## 0.8.1 — switching the heating off by voice

- **climate-guard 1.2.0: `/warm <room> stop`** switches the room's heating off now, and
  ends a wish or a waiver under way; the unit stays off until someone starts it, or the
  guard's own start below `startHeatBelow`. `/warm <room> off` still ends a wish and puts
  the unit back as it was. A unit with no off (a boiler's thermostat) answers with its
  lowest setpoint instead. Voice offers both words: "switch the heating off" is `stop`.
- **Voice never makes up a value.** The model asks when a command needs a temperature or
  a duration nobody said, instead of choosing one.

## 0.8.0 — voice messages, heating wishes, the house's bounds

- **Voice messages in the chat.** Say what you want instead of typing a command. The
  message is heard on the Home Assistant host by the new **Teobeanie Whisper** add-on
  (faster-whisper, in this repository), a language model turns it into the commands the
  house has, and they run as whoever spoke. The model can call only the commands
  `voice.json` lists, each one checked against what it allows; a message with nothing for
  the house gets an answer saying so. `voice.json` runs in `shadow` first. Every message
  is journaled with its transcript, the calls, the tokens and the cost, within
  `llm_monthly_budget_usd`. New option `stt_url` for another transcription server.
  [docs/voice.md](../docs/voice.md).
- **The house's own bounds.** `allowlist.json` takes `"bounds"`, e.g.
  `[{ "entityPrefix": "climate.", "field": "temperature", "min": 17, "max": 22 }]`. They
  come after the SafeActuator's code bounds and every matching bound must pass, so they
  only narrow (a wider one changes nothing). A reload applies them at the next call.
  Decisions read them as `ctx.house.bounds` (`boundFor`), the MCP `house_scope` tool lists
  them, and the simulator vets a spec's calls against `simulate(..., { house: { bounds } })`.
- **Typed commands.** A heuristic may describe its commands' arguments
  (`commandSchema(params, house)`: choices, numbers with a range and `or` words, durations
  read by `parseDuration`); the host merges them over the active instances per command
  (`commandSchemas()`), which is how voice offers and checks a command. `parseDuration`,
  `formatDuration` and `boundFor` join the `teobeanie` module.
- **climate-guard 1.1.0: the wish.** Optional `warm` (`{ "command": "warm", "room": "bedroom" }`):
  `/warm bedroom 21 2h` heats the room at 21° for 2 h (default 3 h, at most `maxHours`, 12),
  within the house's bounds, with no longest run; then the unit goes back as it was (off
  stays off; a heating unit gets the guard's setpoint and a fresh longest run, or the
  setpoint it had where the guard holds none). Someone switching it off ends it; a wish and
  a waiver end each other. `"setpoints": {}` makes a guard that only answers wishes, for a
  boiler's thermostat.
- **Releasing a new add-on.** `scripts/release.sh` takes a `main` that is ahead of
  `origin/main`, so a change that names a new image reaches `main` only with it.

## 0.7.0 — the Infra tab

- **New panel tab: Infra.** The house's infrastructure as Home Assistant sees it now, with
  nothing typed in: what needs a look (alerts on top), the internet link (a UPnP gateway's
  WAN, external address, traffic and uptime), the Wi-Fi mesh (TP-Link Deco nodes: up,
  load, clients, backhaul, firmware), the devices on the network, the tailnet (Tailscale
  machines), and Home Assistant's own health (updates waiting, devices it cannot reach,
  bridges and meter links). The devices are extracted, not listed by hand: every device
  Home Assistant integrates that has a network address (named by its own integration,
  online from its own entities, with the router's node, band and address when the router
  sees it), every Ping host, and the router's other clients while they are online. A known
  device or Ping host offline for 10 minutes is an alert; a client that leaves is not.
  `GET api/infra` serves it; [docs/infra.md](../docs/infra.md) says where each part comes from.
- **Cards can move to the Infra tab.** `tiles.json` takes `"infra": { "cards": [...] }`:
  instance keys, heuristic ids or globs (`"health-watch/*"`). Those cards show on the Infra
  tab, their bad and warn fields among its alerts, and leave the House page.

## 0.6.1 — what the daily summary says

- **The daily summary tells what matters in the house.** Instead of each instance's
  action counts, it reports yesterday's energy from the ledger (euros, electricity, solar,
  gas for heating and hot water, water, showers, the biggest devices, degree days, the
  heat pump route, the day's data problems) and what needs a look now: alarms, open doors
  and windows, low batteries, sensors not reporting, instance cards with a bad field,
  Teobeanie's own open problems, and a pause.
- **The energy ledger no longer zeroes its history when Home Assistant does not answer.**
  A failed `energy/get_prefs` (a dropped connection, a timeout) was taken as "no energy
  dashboard", and every day was closed again with energy.json's sources alone: zero
  electricity, gas and devices. Now only HA's own "not found" means no dashboard; otherwise
  the last preferences stand, and before the first answer nothing is closed.
- **A press Home Assistant repeats is not a press.** An event entity's state is the time of
  its last press, and Home Assistant restores it when the entity comes back from
  unavailable (a Zigbee or Thread button that dropped off the network for a second); the
  `button` package took that for a new press and moved a sun screen. A press older than a
  minute is now declined, and the decline is journaled with its reason. `button` 1.1.0.
- **`button-cover` shares its covers**, so a guard may close them too.
- **New starter package `sun-screen`:** `screen-guard` closes a sun screen after sundown,
  at once in a strong wind, and before rain, which it announces first as an alert and
  closes on after a countdown. It only closes; a close that does not arrive is sent once
  more, then alerted.
- The Energy tab's heat pump band names its last column "Heat pump saves" and shows the saving as a plain amount (a loss as "costs … more").
- The Energy tab's "by use" bars show every metered device that is not heating, cooling, hot water or ventilation (a washing machine, a dryer, a workstation) as a row of its own, by its name, instead of folding it into the rest of the electricity.

## 0.6.0 — a heat pump instead of gas

- **A heat pump instead of gas: the ledger answers whether it pays.**
  - Every day also prices an all-electric alternative: the boiler's heat made by a heat
    pump, each hour at the COP of that hour's outdoor temperature (hot water at its own
    COP) and at that hour's price, with the gas connection's fixed charges saved.
  - The Energy tab's new band "Heat pump instead of gas?", `api/energy/seasons` and the
    MCP `energy` view `seasons` compare the gas route with the heat pump for each heating
    season (October to April) and for the last 12 months, per degree day too.
  - The heat pump is set in energy.json's `heatPump`.
- **The supplier's markup.** A tariff's `importMarkup` adds the supplier's € per imported
  kWh, for price entities that leave it out; export is credited without it.
- Every day is closed again after the update.

## 0.5.3 — a wrong split is not kept

- **A day closed again keeps its old gas split only when the signals were purged for the
  whole day.** 0.5.1 kept a day's split whenever it could not be worked out again, so a
  wrong split stayed (the day the signals began, closed with 0.5.1). Every day is closed
  once more after this update.

## 0.5.2 — the gas split needs the whole day

- **A day's gas is split between hot water and heating only when the signals cover the
  whole day.** The signals must hold a gas meter reading from before midnight. A day the
  signals begin during (a new install, a move) stays unattributed. Before, the shares of
  its last hours stood for the whole day.
- **A fix to how days are closed closes every day again.** The ledger's version is now
  part of what each closed day records, so every day is closed again after this update.

## 0.5.1 — closing the days again after a configuration change

- **A change of energy.json or of Home Assistant's energy preferences closes the past days
  again.** Each closed day now records what it was closed with. A day closed with
  other sources, or with another energy.json, is closed again at the next run, in the
  background. Before, a closed day was final, so days closed before energy.json was
  written stayed without its water meter and gas split. A day whose boiler states are no
  longer in the signals keeps the gas split it had. The days 0.5.0 closed are closed
  once more after the update.

## 0.5.0 — the energy ledger and the Energy tab

- **Energy ledger.** Teobeanie now keeps the house's euros and quantities per hour, day,
  ISO week, month and year: grid import and export, solar, gas, water and each device
  of Home Assistant's energy dashboard. Each hour is priced at its own price.
  - Quantities come from Home Assistant's statistics.
  - Today is computed as it goes, with a projection to the end of the day.
  - Each past day is closed once, in the journal (`teob-energy`). At the first start
    every day the statistics hold is closed, up to five years, in the background.
  - A closed day keeps what Home Assistant forgets: the gas split between hot water and
    heating (from the boiler's states while the signals still hold them) and the
    showers `shower-summary` reported.
  - A counter that goes back or jumps (a reset, an integration added again) counts 0
    for that hour, and is flagged.
  - Degree days put heating costs of mild and cold weeks side by side.
- **Real past prices.** With `priceHistory` set and Home Assistant's EnergyZero
  integration, hours without price statistics are priced from EnergyZero's all-in
  hourly prices, through a service call that only returns data. Gas is the market price
  plus the taxes and markup, derived from the days both are known; days priced this way
  are marked estimated.
- **energy.json** (optional, in the working set):
  - tariffs over time: fixed charges, the energy tax credit, and the export price from
    a date on, for when net metering ends;
  - the price history;
  - a water meter the energy dashboard does not list;
  - the boiler states that split the gas;
  - each device's use (heating, cooling, hot water, ventilation).
  See [docs/energy.md](https://github.com/teob-cc/teobeanie/blob/main/docs/energy.md).
- **The Energy tab**:
  - today's euros so far and projected, by carrier and by use;
  - bars of days, weeks, months and years against a year earlier, per degree day;
  - today's and tomorrow's prices, with the cheapest and dearest hours;
  - a day's hours;
  - the showers;
  - what is wrong with the data.
  It reads only; it switches nothing.
- **MCP `energy`** gives an agent the same ledger: today, periods, or a day's hours.

## 0.4.1 — move to another install

- **Move to another install.** Home Assistant restores an add-on's backup only into the
  same slug; now a house can move from one Teobeanie install to another (the local
  add-on to the store's, or to a new Home Assistant box) with its history. **Export** on
  the Connect page writes the journal (a consistent copy taken while running), the
  revisions, the agent tokens' hashes, the config folder and, when asked, the signals to
  `teobeanie-move/<UTC time>/` in the config folder, with a sha256 per file. Copied into
  the new install's config folder, it is taken in at that install's first start when
  its journal is empty: all or nothing, journaled, and never twice. A person exports
  through the panel; no MCP tool does. See
  [docs/moving.md](https://github.com/teob-cc/teobeanie/blob/main/docs/moving.md).
- **Connect: Mint a token** is always clickable; an empty name gets a hint, Enter mints,
  and a disabled button looks disabled. Before, it looked enabled while it waited for a
  name, so a click did nothing.
- **Releases reach the store only with their images.** The store reads the version from
  `main`; `main` now moves to a release only after both images are pushed and pull
  without a login, so an update is never offered before it can be installed.

## 0.4.0 — develop and operate behaviours over MCP

- **Develop and operate over MCP.** New tools let an agent work on the behaviours
  through the same connection it explores with. Develop, in shadow: `package_list`,
  `package_install` (a starter package), `package_scaffold` (a new package with a
  passing spec), `file_read` and `file_write` (the config folder's working set only),
  `types`, `test_run` (the specs, with vitest's matchers, as the Studio runs them),
  `replay` (the recorder's last days, at most 7), `scope_add` (observe only),
  `instance_upsert` (shadow or off, or a twin) and `package_export` (your entity ids
  swapped for the package's roles, after a privacy scan). Operate: `instance_mode`,
  `scope_operate` (with a reason), `revisions`, `revision_diff`, `rollback`,
  `twin_compare`, `promote`, `pause`, `resume` and `command`. Every change is one
  revision, journaled as `mcp:<agent>` and listed with the tool call; a change the
  reload rejects leaves the folder as it was. An instance goes active only when its
  specs pass and it decided in shadow within the last day, or with a reason that is
  journaled. The operate tools are marked destructive, so a client asks first. No tool
  switches a device.
- **Replay evaluates facts.** A heuristic that reads a fact sees it over the replayed
  history, in `cli.js replay` and the `replay` tool.
- **The Studio's tests use vitest's matchers** (`toMatchObject`, `toContainEqual`,
  `toBeUndefined`, `expect.arrayContaining`, …), the same the `test_run` tool uses.
- **The skills develop and operate over the tools.** The SSH loop stays as the
  fallback, and asks for the Home Assistant token its command line needs.

## 0.3.1 — the agent port is token-only

On Home Assistant OS the host's port mapping shows every client of the agent port as
the Supervisor network's gateway, so 0.3.0's network check there refused every agent.
The agent port now trusts the agent token alone and no longer applies `mcp_networks`
(ingress still does, since Home Assistant passes the real client address). A valid,
unrevoked token is always served; wrong tokens are counted per address and in all, and
past the limit they get 429 without being hashed, so one bad client cannot lock out the
others. The local deploy script names a version after the commit, also for a tag.

## 0.3.0 — facts, revisions, explore and connect

- **Revisions and rollback.** Every applied change to the config folder is a numbered
  revision, its files kept under `/data/revisions`; the Heuristics tab lists them with
  who and what, shows a diff, and rolls back to any of them (a revision itself). Facts
  come back with their files and are evaluated again. The file watch now also reloads
  on changes in `heuristics/`, `packages/` and the lock.
- **Shadow twins.** `"twinOf"` runs a new version of an instance beside it in shadow,
  on the same inputs and facts; the panel shows where their decisions differ (per
  signal and per fact change), and Promote swaps
  them in one revision.
- **Explore Home Assistant over MCP.** New read-only tools read all of Home Assistant
  through Teobeanie, outside the house scope too: `ha_registry` (areas, devices,
  entities), `ha_states`, `ha_history` (at most 7 days a call) and `ha_services`.
  Nothing they read is recorded, only the call. Home Assistant's own MCP server is not
  needed. `suggest` names the behaviour packages whose roles your entities fill, with
  the instance's entities bound, the same area's first. `house_state` also returns the
  instances' cards. The onboard skill uses these tools instead of Home Assistant's REST
  API.
- **Connect an agent from the panel.** The add-on opens an agent port (8199) that
  serves the MCP tools and nothing else. Mint a token for each agent on the panel's new
  **Connect** page, paste the `claude mcp add --transport http …` line it shows, and
  revoke the token when the agent should stop. Tokens are kept as salted hashes, and
  minting, revoking and every tool call are journaled with the token's name. No Home
  Assistant token or bridge is needed to connect any more; the bridge through ingress
  stays as the fallback. The port can be moved or closed in the add-on's Network
  section.
- **The agent port refuses a hidden client.** When the host's port mapping shows every
  client as the Supervisor network's gateway (172.30.32.1, inside the default
  172.16.0.0/12), the agent port refuses it with a 403 that says why, and logs it once.
  Use the bridge through ingress, or list `172.30.32.0/23` in `mcp_networks` on purpose.
- **Facts: derived state.** `fact(id, ({ ha, held, within, between, sun, outdoor }) => value)`
  says once what several behaviours need ("nobody near the garage for 5 minutes"), with a
  value and a since. Facts live in packages and in `heuristics/*.ts`, may read other facts
  (a cycle is refused), are journaled only when the value changes (`FactChanged` in
  `teob-fact/<id>`, caused by the signal or the hold behind it) and are typed in
  `ha.d.ts`. Rules read `ha.facts.<name>`, deciders `ctx.fact(id)` with the fact declared
  in `facts`, and `simulate()` runs facts alongside (`sim.fact(id)`). The House page lists
  them with their timelines; `api/facts`, `api/house`, `api/timeline?fact=`, and the MCP
  `house_state` and `timeline` tools show them. door-watch's `door-nag` takes
  `onlyWhileFact`: remind only while a fact such as `nobody-near-garage` holds.

## 0.2.0 — first public alpha

Teobeanie runs a house's behaviours as small pure functions written in TypeScript,
with tests, and journals every decision it makes with the reason and the readings it
used. You build and change those behaviours with your own AI agent, which reads the
house through MCP.

- **Behaviour packages, pre-installed and editable.** Each behaviour is a package in
  the config folder's `packages/<name>/`: a `teobeanie.json` manifest (version, platform
  range, roles, uses), the code, its specs, a README and an example instance. On start
  the add-on adds the starter packages you do not have yet and never overwrites one you
  changed: sensor-light, trigger, hold, button, relay-pulse, door-watch, water-meter,
  leak-guard, appliance, garage-door, climate-guard.
- **Roles.** A package's manifest says which entities each heuristic needs (domain,
  device classes, one or several, optional, read or switched), checked against its
  parameter schema.
- **Lock file.** `teobeanie.lock.json` records where each package came from, its version
  and its hash, so a package you changed shows as modified.
- **Cards.** A heuristic can give each instance a card on the House page: a few values
  and buttons that run the instance's commands, computed by a pure `view`.
- **Journal and causation chains.** Every decision is a journaled event with its
  reason, its actions and the chain back to the sensor change that started it. Timers
  survive restarts.
- **Shadow mode.** Each behaviour starts in shadow by its own `mode`, and `shadow_mode` is an
  emergency switch, off by default, that forces every instance to shadow. Shadow instances decide and journal
  what they would do without acting. The panel shows how often your existing
  automations made the same call.
- **SafeActuator.** Every service call passes one gate: the house scope, per-entity
  ownership, no `toggle`, value bounds, rate limits, services that are never automated,
  and a global pause.
- **Replay.** `cli.js replay` runs an instance over recorded history before it touches
  anything, and compares its calls with what the house did.
- **Studio.** Your own rules and heuristics in an editor typed against the house scope,
  with their tests running as you type; the packages read-only next to them.
- **House view.** The whole house scope, live and grouped (energy, doors and windows,
  lights, climate, outdoor, presence, safety), with the instances' cards.
- **Instances from the panel.** Add and edit instances with a form built from each
  heuristic's parameter schema; switch modes and pause from the panel. Every change is
  journaled with who made it.
- **MCP read tools.** `house_scope`, `house_state`, `recent_changes`, `history`,
  `heuristics`, `heuristic_source`, `decisions`, `chain`, `signals`, `timeline`,
  `outdoor`, `tool_calls` and `whoami`: read-only and limited to the house scope, every
  call journaled with its caller. `scripts/teobeanie-mcp-bridge.mjs` connects a local
  MCP client.
- **MCP from the LAN.** The tools are reached through Home Assistant ingress from the
  networks in the `mcp_networks` option: the private LAN ranges and Tailscale by
  default. A public address is refused.
- **Telegram.** Notices, a second chat for alerts, `/commands` from the chat, problems
  (Home Assistant down, refused or failed actions, a heuristic throwing, another
  automation on Teobeanie's entities) and an optional daily summary.
- **Privacy scan.** `scripts/privacy-scan.mjs` checks a tree or an exported package for
  one house's data: a private deny list, chat ids, tokens, private addresses and entity
  ids that are not generic placeholders.
- **Prebuilt images** for `amd64` and `aarch64` on GHCR.
