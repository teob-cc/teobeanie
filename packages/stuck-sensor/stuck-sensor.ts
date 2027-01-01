// stuck-sensor — tells people when a device hangs: it is still there in Home Assistant,
// but none of its values change any more. A smart meter's reader that keeps sending the
// last telegram looks alive to every check on "unavailable" and to every check on when it
// last reported; only the values standing still give it away.
//
// An instance is one device: a few of its sensors, of which at least one always moves
// within stuckAfterMin while it works (a meter's power, not a door or a gas total in
// summer). Any of them changing is a sign of life. Going unavailable is not: a device
// that drops out for that long is told too.
//
// Only a changed value reaches a heuristic, so the same value written again (also with
// force_update, which moves last_changed) never counts. A fast sensor changes every
// second: the timer is moved only once a quarter of stuckAfterMin has passed, so the
// journal gets a handful of entries per stuckAfterMin, and the message comes between
// stuckAfterMin and a quarter more after the last change.

import { defineHeuristic, fill, heldSince, minutes, notify, param, setTimer, type DecideCtx, type Infer, type Observed, type TimerOp } from "teobeanie";

const STUCK_TEXT = "{name} seems to hang: {problem} for {duration} ({values}). It may need a restart.";
const BACK_TEXT = "{name} works again: its values change, after {duration}.";

const PARAMS = param.object({
  name: param.text().doc("The device, as the messages name it: \"Smart meter\"."),
  sensors: param.entities("sensor").doc("Its sensors: any of them changing shows that it works. Take ones that never stand still for long."),
  stuckAfterMin: param.duration("min", { positive: true }).default(30).doc("No value changed for this long: it hangs."),
  text: param.text().default(STUCK_TEXT).doc("The message; {name}, {problem} (\"no value has changed\", or \"no readings\" when all are unavailable), {duration} and {values} are filled in."),
  backText: param.text().default(BACK_TEXT).doc("The message when a value changes again; {name} and {duration} (since the last change before it hung) are filled in."),
});

export type StuckSensorParams = Infer<typeof PARAMS>;

type States = Record<string, string>;

type Event =
  /** No value changed since `since`; `states` is what they stand at. */
  | { tag: "Stuck"; since: number; states: States }
  | { tag: "Moving"; entity: string };

interface State {
  stuck: { since: number; states: States } | null;
}

const CHECK = "check";
const QUIET = ["unavailable", "unknown"];
/** The most values a message lists. */
const MAX_LISTED = 3;

const quiet = (state: string | undefined): boolean => state === undefined || QUIET.includes(state);

/** "45 min", "5 h 40 min". */
const duration = (ms: number): string => {
  const min = Math.max(1, Math.round(ms / 60_000));
  const rest = min % 60;
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${rest > 0 ? ` ${rest} min` : ""}`;
};

const labelOf = (entity: string, s: Observed | undefined): string => {
  const name = s?.attributes["friendly_name"];
  return typeof name === "string" && name !== "" ? name : entity;
};

const reading = (s: Observed | undefined): string => {
  if (s === undefined) return "not known";
  const unit = s.attributes["unit_of_measurement"];
  return typeof unit === "string" && unit !== "" && !quiet(s.state) ? `${s.state} ${unit}` : s.state;
};

type Ctx = DecideCtx<StuckSensorParams>;

const limitOf = (p: StuckSensorParams): number => minutes(p.stuckAfterMin ?? 30);

const statesNow = (ctx: Ctx): States =>
  Object.fromEntries(ctx.params.sensors.flatMap((e) => {
    const s = ctx.get(e);
    return s === undefined ? [] : [[e, s.state]];
  }));

/** The check carries when it is due: one that fires later than that was held up, Teobeanie not running. */
const check = (at: number): TimerOp => setTimer(CHECK, at, at);
const LATE_MS = minutes(1);

const checkLater = (ctx: Ctx): TimerOp => check(ctx.now + limitOf(ctx.params) * 1.25);

export const stuckSensor = defineHeuristic<StuckSensorParams, State, Event>({
  id: "stuck-sensor",
  pattern: "notice",
  title: "Stuck sensor",
  description: "Tells the household when a device hangs: its sensors keep their last values, or drop out, for longer than they ever do while it works.",
  guarantees: "Only tells people, never switches or restarts anything; one message when the device hangs and one when its values change again, also across a restart.",
  params: PARAMS,
  watch: (p) => p.sensors,
  actuates: () => [],
  initial: () => ({ stuck: null }),

  view(state, ctx) {
    const p = ctx.params;
    const status =
      state.stuck !== null
        ? { label: "Values", value: "standing still", since: state.stuck.since, tone: "bad" as const }
        : { label: "Values", value: "changing", tone: "ok" as const };
    return {
      title: p.name,
      fields: [
        status,
        ...p.sensors.map((e) => {
          const s = ctx.get(e);
          return { label: labelOf(e, s), value: reading(s), ...(s !== undefined && s.since > 0 ? { since: s.since } : {}) };
        }),
      ],
    };
  },

  decide(state, input, ctx) {
    const p = ctx.params;
    const limit = limitOf(p);

    const moving = (stuck: NonNullable<State["stuck"]>, entity: string) => ({
      why: `${entity} changed again`,
      events: [{ tag: "Moving" as const, entity }],
      actions: [notify(fill(p.backText ?? BACK_TEXT, { name: p.name, duration: duration(ctx.now - stuck.since) }))],
      timers: [checkLater(ctx)],
    });

    switch (input.kind) {
      case "signal": {
        if (quiet(input.state)) return undefined;
        // The value it hung at, back after an "unavailable", is no new value.
        if (state.stuck !== null) return state.stuck.states[input.entity] === input.state ? undefined : moving(state.stuck, input.entity);
        const due = ctx.timer(CHECK);
        return due === undefined || due < ctx.now + limit ? { timers: [checkLater(ctx)] } : undefined;
      }
      case "timer": {
        if (state.stuck !== null) return undefined;
        const last = heldSince(ctx, p.sensors);
        const states = statesNow(ctx);
        // Teobeanie was not running when a value changed: count from that change.
        const late = typeof input.data === "number" && ctx.now - input.data > LATE_MS;
        if (late && last + limit > ctx.now) return { why: "a value changed while the check was held up", timers: [check(last + limit)] };
        // A meter written with force_update has a last_changed that keeps moving: at least the limit.
        const since = last > 0 ? Math.min(last, ctx.now - limit) : ctx.now - limit;
        const problem = p.sensors.every((e) => quiet(states[e])) ? "no readings" : "no value has changed";
        const listed = p.sensors.slice(0, MAX_LISTED).map((e) => `${labelOf(e, ctx.get(e))} ${reading(ctx.get(e))}`);
        const more = p.sensors.length - listed.length;
        const values = [...listed, ...(more > 0 ? [`and ${more} more`] : [])].join(", ");
        return {
          why: `${p.name}: ${problem} for ${duration(ctx.now - since)}`,
          events: [{ tag: "Stuck", since, states }],
          actions: [notify(fill(p.text ?? STUCK_TEXT, { name: p.name, problem, duration: duration(ctx.now - since), values }))],
        };
      }
      case "start": {
        if (state.stuck !== null) {
          const { states } = state.stuck;
          const entity = p.sensors.find((e) => states[e] !== undefined && !quiet(ctx.get(e)?.state) && ctx.get(e)?.state !== states[e]);
          return entity === undefined ? undefined : moving(state.stuck, entity);
        }
        const last = heldSince(ctx, p.sensors);
        return { why: "watching for values that stand still", timers: [check(Math.max(ctx.now, (last > 0 ? last : ctx.now) + limit))] };
      }
      default:
        return undefined;
    }
  },

  evolve(_state, event) {
    switch (event.tag) {
      case "Stuck":
        return { stuck: { since: event.since, states: event.states } };
      case "Moving":
        return { stuck: null };
    }
  },
});

export default stuckSensor;
