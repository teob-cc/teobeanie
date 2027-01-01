# Stuck sensor

Tells the household when a device hangs: it still reports, but its values no longer change.

## `stuck-sensor` — Stuck sensor

Tells the household when a device hangs: its sensors keep their last values, or drop out, for longer than they ever do while it works.

**Guarantees.** Only tells people, never switches or restarts anything; one message when the device hangs and one when its values change again, also across a restart.

| Role | Entities | Notes |
|---|---|---|
| `sensors` | sensor (power) | several · Sensors of one device that never stand still for long while it works: a smart meter's power. |

## How it works

A smart meter's reader can hang and keep sending its last telegram. Nothing turns
unavailable and the sensors keep reporting, but every value stands still: energy costs,
the gas of a shower and anything else computed from them are wrong until someone notices.

One instance is one device. Any of its `sensors` changing is a sign of life. When none has
changed for `stuckAfterMin` (default 30), one message says so, with the values they stand
at:

> Smart meter seems to hang: no value has changed for 16 min (Power delivered 0.412 kW,
> Power returned 0 kW). It may need a restart.

When a value changes again, one more message says so. In between, the card and the daily
summary show the device as standing still. A device whose sensors are all unavailable that
long is told as "no readings".

The message comes between `stuckAfterMin` and a quarter more after the last change.

**Choose sensors that move.** A smart meter's power changes every few seconds. Give both
directions if the house has solar panels: while the sun covers the house, the power
delivered stands at 0. A gas or water total can rightly stand still for hours, and so can
a switch, a contact or a plug with nothing on: leave those out, or set `stuckAfterMin`
longer than they ever stand still.

## Try it

`example.json` is one instance. Copy it into the `instances` of `heuristics.json`, replace the
entity ids with yours, and leave it in shadow until its decisions look right.

```json
{"heuristic": "stuck-sensor", "id": "smart-meter", "mode": "shadow", "params": {"name": "Smart meter", "sensors": ["sensor.grid_power_import", "sensor.grid_power_export"], "stuckAfterMin": 15}}
```

The specs (`*.test.ts`) run on the simulator: `pnpm test` in the Teobeanie repository.
