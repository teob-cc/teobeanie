import { describe, expect, it, simulate } from "teobeanie/test";
import { minutes, seconds } from "teobeanie";
import { stuckSensor, type StuckSensorParams } from "./stuck-sensor.ts";

const DELIVERED = "sensor.grid_power_import";
const RETURNED = "sensor.grid_power_export";
const p: StuckSensorParams = { name: "Smart meter", sensors: [DELIVERED, RETURNED], stuckAfterMin: 20 };
const kw = (name: string) => ({ friendly_name: name, unit_of_measurement: "kW" });
const world = {
  [DELIVERED]: { state: "0.500", attributes: kw("Power delivered") },
  [RETURNED]: { state: "0", attributes: kw("Power returned") },
};

type S = ReturnType<typeof simulate>;

/** A reading every 10 s for `min` minutes; ends at 0.400 kW. */
const run = (sim: S, min: number): void => {
  for (let i = min * 6; i > 0; i--) sim.advance(seconds(10)).set(DELIVERED, (0.4 + ((i - 1) % 7) / 100).toFixed(3), kw("Power delivered"));
};
const timersSet = (sim: S): number => sim.journal.filter((j) => j.event.tag === "TimerSet").length;

describe("stuck-sensor", () => {
  it("values that keep changing are fine, and a fast sensor hardly touches the journal", () => {
    const sim = simulate(stuckSensor, p, world).start();
    run(sim, 120);
    expect(sim.calls()).toEqual([]);
    expect(timersSet(sim)).toBeLessThan(30); // 720 readings
  });

  it("values standing still: one message, and one when they change again", () => {
    const sim = simulate(stuckSensor, p, world).start();
    run(sim, 60);
    sim.advance(minutes(19));
    expect(sim.calls()).toEqual([]);
    sim.advance(minutes(6)); // at most a quarter over the 20 min
    expect(sim.calls()).toHaveLength(1);
    expect(sim.calls()[0]).toMatch(
      /^notify: Smart meter seems to hang: no value has changed for 2\d min \(Power delivered 0\.400 kW, Power returned 0 kW\)\. It may need a restart\.$/,
    );
    sim.advance(minutes(295));
    expect(sim.calls()).toHaveLength(1);
    sim.set(DELIVERED, "1.065", kw("Power delivered"));
    expect(sim.calls().slice(1)).toEqual(["notify: Smart meter works again: its values change, after 5 h 20 min."]);
    run(sim, 60);
    expect(sim.calls()).toHaveLength(2);
  });

  it("the same value written again (force_update) is no sign of life", () => {
    const sim = simulate(stuckSensor, p, world).start();
    run(sim, 30);
    for (let i = 0; i < 26 * 6; i++) sim.advance(seconds(10)).set(DELIVERED, "0.400", kw("Power delivered"), { force: true });
    expect(sim.calls()).toEqual([expect.stringContaining("no value has changed for 20 min")]);
  });

  it("one sensor at 0 is fine while the other one changes", () => {
    const sim = simulate(stuckSensor, p, world).start();
    sim.set(DELIVERED, "0", kw("Power delivered"));
    for (let i = 1; i <= 60; i++) sim.advance(minutes(2)).set(RETURNED, String(i / 10), kw("Power returned"));
    expect(sim.calls()).toEqual([]);
  });

  it("all unavailable for that long is told too; a short dropout is not", () => {
    const sim = simulate(stuckSensor, p, world).start();
    const drop = () => sim.set(DELIVERED, "unavailable").set(RETURNED, "unavailable");
    run(sim, 30);
    drop().advance(minutes(5));
    run(sim, 30);
    expect(sim.calls()).toEqual([]);
    drop().advance(minutes(26));
    expect(sim.calls()).toHaveLength(1);
    expect(sim.calls()[0]).toContain("Smart meter seems to hang: no readings for 2");
  });

  it("the value it hung at, back after an unavailable, does not count as working", () => {
    const sim = simulate(stuckSensor, p, world).start();
    run(sim, 30);
    sim.advance(minutes(30)).set(DELIVERED, "unavailable").advance(minutes(1)).set(DELIVERED, "0.400", kw("Power delivered"));
    expect(sim.calls()).toHaveLength(1);
    sim.set(DELIVERED, "0.410", kw("Power delivered"));
    expect(sim.calls()).toHaveLength(2);
  });

  it("a device that already hangs at the first start is told at once, and a restart does not repeat it", () => {
    const t0 = Date.UTC(2026, 0, 5, 12, 0, 0);
    const since = t0 - minutes(90);
    const sim = simulate(stuckSensor, p, { [DELIVERED]: { state: "0.5", since }, [RETURNED]: { state: "0", since } }, { t0 }).start().advance(minutes(1));
    expect(sim.calls()).toEqual([expect.stringContaining(`no value has changed for 1 h 30 min (${DELIVERED} 0.5, ${RETURNED} 0)`)]);
    sim.start().advance(minutes(60));
    expect(sim.calls()).toHaveLength(1);
  });

  it("a check held up while Teobeanie was not running counts from the last change", () => {
    const now = Date.UTC(2026, 0, 5, 12, 0, 0);
    const at = now - minutes(60);
    const fire = (since: number) => {
      const get = () => ({ value: 0.5, state: "0.5", since, attributes: {} });
      const ctx = { now, params: p, instance: "sim", get, value: () => 0.5, timer: () => undefined, fact: () => undefined, house: {} };
      return stuckSensor.decide({ stuck: null }, { kind: "timer", at: now, timer: "check", data: at }, ctx);
    };
    expect(fire(now - minutes(1))).toEqual({ why: "a value changed while the check was held up", timers: [{ op: "set", timer: "check", at: now + minutes(19), data: now + minutes(19) }] });
    expect(fire(now - minutes(90))?.events).toMatchObject([{ tag: "Stuck", since: now - minutes(90) }]);
  });

  it("the card says since when the values stand still", () => {
    const sim = simulate(stuckSensor, p, world).start();
    run(sim, 30);
    expect(sim.card().card).toMatchObject({ title: "Smart meter", fields: [{ label: "Values", value: "changing", tone: "ok" }, { label: "Power delivered", value: "0.400 kW" }, { label: "Power returned" }] });
    const last = sim.now;
    sim.advance(minutes(30));
    expect(sim.card().card!.fields[0]).toEqual({ label: "Values", value: "standing still", since: last, tone: "bad" });
  });
});
