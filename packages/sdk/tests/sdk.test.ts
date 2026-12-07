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

test("supports pre-abort, in-flight cancellation, and reuse after cancellation", async () => {
  const { CollectionAbortedError } = await import("../src/index.ts");
  let calls = 0,
    cleaned = 0;
  const lab = new FingerprintLab({
    collectors: [
      {
        name: "waiting",
        category: "Test",
        collect({ signal }) {
          calls++;
          return new Promise((resolve) => {
            const timer = setTimeout(() => resolve(true), 1000);
            signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                cleaned++;
              },
              { once: true },
            );
          });
        },
      },
    ],
  });
  const pre = new AbortController();
  pre.abort();
  await assert.rejects(
    lab.collect({ signal: pre.signal }),
    CollectionAbortedError,
  );
  assert.equal(calls, 0);
  const controller = new AbortController();
  const task = lab.collect({ signal: controller.signal });
  await new Promise((resolve) => setTimeout(resolve, 5));
  controller.abort();
  await assert.rejects(task, CollectionAbortedError);
  assert.equal(calls, 1);
  assert.equal(cleaned, 1);
});
test("timeouts notify custom collectors to clean up and retain timeout outcome", async () => {
  let cleaned = false;
  const lab = new FingerprintLab({
    timeoutMs: 10,
    collectors: [
      {
        name: "waiting",
        category: "Test",
        collect({ signal }) {
          return new Promise((_, reject) => {
            signal.addEventListener(
              "abort",
              () => {
                cleaned = true;
                reject(new Error("custom cleanup error"));
              },
              { once: true },
            );
          });
        },
      },
      { name: "next", category: "Test", collect: () => 42 },
    ],
  });
  const result = await lab.collect();
  assert.equal(cleaned, true);
  assert.match(result.signals[0].error!, /timed out/);
  assert.equal(result.signals[1].value, 42);
});
test("cancellation listeners are removed on success and failures", async () => {
  const controller = new AbortController();
  let added = 0,
    removed = 0;
  const signal = controller.signal;
  const add = signal.addEventListener.bind(signal),
    remove = signal.removeEventListener.bind(signal);
  signal.addEventListener = (
    ...args: Parameters<typeof signal.addEventListener>
  ) => {
    added++;
    return add(...args);
  };
  signal.removeEventListener = (
    ...args: Parameters<typeof signal.removeEventListener>
  ) => {
    removed++;
    return remove(...args);
  };
  await new FingerprintLab({
    collectors: [
      { name: "ok", category: "Test", collect: () => true },
      {
        name: "bad",
        category: "Test",
        collect() {
          throw 42;
        },
      },
    ],
  }).collect({ signal });
  assert.equal(added, 2);
  assert.equal(removed, added);
});
test("independent concurrent runs do not share cancellation or observations", async () => {
  let calls = 0;
  const lab = new FingerprintLab({
    collectors: [
      {
        name: "counter",
        category: "Test",
        async collect() {
          const value = ++calls;
          await new Promise((r) => setTimeout(r, 15));
          return value;
        },
      },
    ],
  });
  const controller = new AbortController();
  const cancelled = lab.collect({ signal: controller.signal }),
    healthy = lab.collect();
  const rejection = assert.rejects(cancelled, { name: "AbortError" });
  await new Promise((r) => setTimeout(r, 2));
  controller.abort();
  await rejection;
  assert.equal((await healthy).signals[0].value, 2);
  assert.equal((await lab.collect()).signals[0].value, 3);
});
test("SSR collection is safe and marks browser collectors unsupported", async () => {
  const { defaultCollectorNames, collectorNames, presets } =
    await import("../src/index.ts");
  const standard = await new FingerprintLab().collect();
  assert.equal(standard.signals.length, 8);
  assert.ok(standard.signals.every((s) => s.status === "unsupported"));
  assert.equal(defaultCollectorNames.length, 8);
  assert.equal(collectorNames.length, 24);
  assert.equal(
    (await new FingerprintLab({ preset: "minimal" }).collect()).signals.length,
    4,
  );
  assert.equal(
    (await new FingerprintLab({ preset: "extended" }).collect()).signals.length,
    11,
  );
  assert.equal(
    (await new FingerprintLab({ preset: "extended", collectors: [] }).collect())
      .signals.length,
    0,
  );
  assert.ok(Object.isFrozen(presets.standard));
  assert.throws(() => new FingerprintLab({ preset: "toString" as never }));
  assert.throws(() => new FingerprintLab({ collectors: "browser" as never }));
});
test("rejects named array properties without executing overridden methods", () => {
  let called = false;
  const array = [1, 2];
  Object.defineProperty(array, "map", {
    value: () => {
      called = true;
      return [];
    },
    enumerable: true,
  });
  assert.throws(() => canonicalize(array));
  assert.equal(called, false);
  const deep: unknown[] = [],
    root = deep;
  let last = deep;
  for (let i = 0; i < 110; i++) {
    const child: unknown[] = [];
    last.push(child);
    last = child;
  }
  assert.throws(() => canonicalize(root), /nesting/);
  const value = Object.create(null);
  value["__proto__"] = { a: 1 };
  assert.equal(canonicalize(value), '{"__proto__":{"a":1}}');
});
test("malformed error values cannot crash collection", async () => {
  const unreadable = {
    toString() {
      throw new Error("bad coercion");
    },
  };
  const result = await new FingerprintLab({
    collectors: [
      {
        name: "bad",
        category: "Test",
        collect() {
          throw unreadable;
        },
      },
      { name: "ok", category: "Test", collect: () => true },
    ],
  }).collect();
  assert.equal(
    result.signals[0].error,
    "Collector failed with an unreadable error",
  );
  assert.equal(result.signals[1].value, true);
});
test("validation rejects ambiguous or normalized invalid dates", () => {
  assert.equal(isFingerprint({ ...fixture([]), collectedAt: "1" }), false);
  assert.equal(
    isFingerprint({ ...fixture([]), collectedAt: "2026-02-31T00:00:00Z" }),
    false,
  );
  assert.equal(
    isFingerprint({ ...fixture([]), collectedAt: "2026-01-01T00:00:00.000Z" }),
    true,
  );
});

test("timed-out offline audio disconnects nodes even if rendering never settles", async () => {
  const names = ["window", "document", "OfflineAudioContext"];
  const descriptors = names.map((name) =>
    Object.getOwnPropertyDescriptor(globalThis, name),
  );
  let disconnected = 0,
    stopped = 0;
  const oscillator = {
    type: "",
    frequency: { value: 0 },
    connect() {},
    start() {},
    stop() {
      stopped++;
    },
    disconnect() {
      disconnected++;
    },
  };
  const compressor = {
    threshold: { value: 0 },
    knee: { value: 0 },
    ratio: { value: 0 },
    attack: { value: 0 },
    release: { value: 0 },
    connect() {},
    disconnect() {
      disconnected++;
    },
  };
  class StalledAudio {
    destination = {};
    createOscillator() {
      return oscillator;
    }
    createDynamicsCompressor() {
      return compressor;
    }
    startRendering() {
      return new Promise(() => {});
    }
  }
  try {
    for (const [name, value] of Object.entries({
      window: {},
      document: {},
      OfflineAudioContext: StalledAudio,
    }))
      Object.defineProperty(globalThis, name, { value, configurable: true });
    const result = await new FingerprintLab({
      collectors: ["audio"],
      timeoutMs: 10,
    }).collect();
    assert.equal(result.signals[0].status, "error");
    assert.match(result.signals[0].error!, /timed out/);
    assert.equal(disconnected, 2);
    assert.equal(stopped, 1);
  } finally {
    names.forEach((name, i) => {
      const descriptor = descriptors[i];
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
});
