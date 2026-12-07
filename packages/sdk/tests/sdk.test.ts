import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FingerprintLab,
  canonicalize,
  compare,
  isFingerprint,
  signature,
  type FingerprintResult,
} from "../src/index.ts";
test("isolates failures while retaining subsequent results and timing", async () => {
  const r = await new FingerprintLab({
    collectors: [
      {
        name: "broken",
        category: "test",
        collect() {
          throw new Error("blocked");
        },
      },
      { name: "healthy", category: "test", collect: () => ({ x: 1 }) },
    ],
  }).collect();
  assert.equal(r.signals[0].status, "error");
  assert.equal(r.signals[0].value, null);
  assert.equal(r.signals[1].status, "success");
  assert.ok(r.durationMs >= 0);
  assert.ok(isFingerprint(r));
});
test("canonical values ignore object order but retain array order", () => {
  assert.equal(
    canonicalize({ z: 1, a: { b: 2, a: 1 } }),
    canonicalize({ a: { a: 1, b: 2 }, z: 1 }),
  );
  assert.notEqual(canonicalize([1, 2]), canonicalize([2, 1]));
});
const fixture = (signals: FingerprintResult["signals"]): FingerprintResult => ({
  schemaVersion: "1",
  sdkVersion: "0.1.0",
  collectedAt: "2026-01-01T00:00:00Z",
  durationMs: 1,
  signals,
});
const signal = (
  name: string,
  value: unknown,
  status: "success" | "unsupported" = "success",
) => ({ name, value, status, category: "test", durationMs: 1 });
test("comparison excludes timings and distinguishes unavailable and absent signals", () => {
  const a = fixture([
    signal("stable", { a: 1, b: 2 }),
    signal("unavailable", null, "unsupported"),
    signal("removed", 1),
  ]);
  const b = fixture([
    { ...signal("stable", { b: 2, a: 1 }), durationMs: 99 },
    signal("unavailable", null),
  ]);
  const d = compare(a, b);
  assert.equal(d.find((s) => s.name === "stable")?.state, "unchanged");
  assert.equal(d.find((s) => s.name === "unavailable")?.state, "changed");
  assert.equal(d.find((s) => s.name === "removed")?.state, "missing");
  assert.equal(
    signature(fixture([signal("a", 1), signal("b", 2)])),
    signature(fixture([signal("b", 2), signal("a", 1)])),
  );
});
test("import validation rejects malformed, duplicate and invalid timestamp observations", () => {
  assert.equal(isFingerprint({ signals: [] }), false);
  assert.equal(
    isFingerprint({ ...fixture([]), collectedAt: "yesterday" }),
    false,
  );
  assert.equal(isFingerprint(fixture([signal("x", 1), signal("x", 2)])), false);
  assert.equal(
    isFingerprint(fixture([{ ...signal("x", 1), durationMs: -1 }])),
    false,
  );
});
test("rejects duplicate collector names", () => {
  assert.throws(
    () => new FingerprintLab({ collectors: ["browser", "browser"] }),
  );
});

test("timeouts and unavailable custom APIs do not stop subsequent collectors", async () => {
  const { UnsupportedSignalError } = await import("../src/index.ts");
  const result = await new FingerprintLab({
    timeoutMs: 15,
    collectors: [
      { name: "hung", category: "Test", collect: () => new Promise(() => {}) },
      {
        name: "unsupported",
        category: "Test",
        collect() {
          throw new UnsupportedSignalError("disabled");
        },
      },
      { name: "last", category: "Test", collect: () => true },
    ],
  }).collect();
  assert.equal(result.signals[0].status, "error");
  assert.match(result.signals[0].error!, /timed out/);
  assert.equal(result.signals[1].status, "unsupported");
  assert.equal(result.signals[2].value, true);
});
test("rejects lossy custom values and snapshots mutable objects", async () => {
  const mutable = { a: 1 };
  const cycle: Record<string, unknown> = {};
  cycle.self = cycle;
  const invalid = [
    undefined,
    NaN,
    Infinity,
    1n,
    cycle,
    new Date(),
    { a: undefined },
    [undefined],
    new Array(2),
  ];
  for (const value of invalid) {
    assert.throws(() => canonicalize(value));
    const result = await new FingerprintLab({
      collectors: [{ name: "invalid", category: "Test", collect: () => value }],
    }).collect();
    assert.equal(result.signals[0].status, "error");
  }
  const r = await new FingerprintLab({
    collectors: [{ name: "mutable", category: "Test", collect: () => mutable }],
  }).collect();
  mutable.a = 2;
  assert.deepEqual(r.signals[0].value, { a: 1 });
});
test("canonical ordering is locale-independent and validates getter safety", () => {
  assert.equal(canonicalize({ ä: 1, z: 2, A: 3 }), '{"A":3,"z":2,"ä":1}');
  let executed = false;
  const value = {
    get x() {
      executed = true;
      return 1;
    },
  };
  assert.throws(() => canonicalize(value));
  assert.equal(isFingerprint(value), false);
  assert.equal(executed, false);
  for (const value of [
    null,
    1,
    [],
    { ...fixture([]), signals: [null] },
    fixture([{ ...signal("x", null), status: "error", value: 1 }]),
  ])
    assert.equal(isFingerprint(value), false);
});
test("validates configuration and rejects inherited collector names", () => {
  for (const timeoutMs of [0, -1, NaN, Infinity, 2 ** 32])
    assert.throws(() => new FingerprintLab({ timeoutMs }));
  assert.throws(
    () => new FingerprintLab({ collectors: ["toString" as never] }),
  );
  assert.throws(
    () =>
      new FingerprintLab({
        collectors: [{ name: "", category: "Test", collect: () => 1 }],
      }),
  );
});
