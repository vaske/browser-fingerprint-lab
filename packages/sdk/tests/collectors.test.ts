import { test } from "node:test";
import assert from "node:assert/strict";
import { contextCollectors } from "../src/collectors/context.ts";
import { platformCollectors } from "../src/collectors/platform.ts";
import { graphicsCollectors } from "../src/collectors/graphics.ts";
import {
  FingerprintLab,
  canonicalize,
  collectorNames,
  collectorMetadata,
  presets,
  signature,
  compareDetailed,
  type FingerprintResult,
  type SignalCollector,
} from "../src/index.ts";
const ctx = () => ({ signal: new AbortController().signal });
async function globals(
  values: Record<string, unknown>,
  run: () => Promise<void>,
) {
  const descriptors = Object.keys(values).map(
    (name) =>
      [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
  );
  try {
    for (const [name, value] of Object.entries(values))
      Object.defineProperty(globalThis, name, { value, configurable: true });
    await run();
  } finally {
    for (const [name, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
}
async function collect(collector: SignalCollector) {
  return (await collector.collect(ctx())) as Record<string, any>;
}

test("comprehensive covers every registry entry while existing presets stay fixed", async () => {
  assert.equal(collectorNames.length, 24);
  assert.equal(new Set(collectorNames).size, 24);
  assert.equal(presets.standard.length, 8);
  assert.equal(presets.extended.length, 11);
  assert.equal(presets.comprehensive.length, 24);
  assert.deepEqual(
    Object.keys(collectorMetadata).sort(),
    [...collectorNames].sort(),
  );
  const result = await new FingerprintLab({
    preset: "comprehensive",
  }).collect();
  assert.equal(result.signals.length, 24);
  assert.ok(result.signals.every((s) => s.status === "unsupported"));
  assert.ok(Object.isFrozen(collectorMetadata.storage));
});
test("privacy preferences preserve explicit false and missing values", async () => {
  await globals({ navigator: { globalPrivacyControl: false } }, async () => {
    const r = await collect(contextCollectors.privacy);
    assert.deepEqual(r.globalPrivacyControl, {
      status: "available",
      value: false,
    });
    assert.equal(r.doNotTrack.status, "unsupported");
  });
});
test("preferences distinguish unknown queries from supported no-preference", async () => {
  await globals(
    {
      matchMedia: (query: string) => ({
        media: query,
        matches:
          query === "(prefers-reduced-motion: no-preference)" ||
          query === "(prefers-color-scheme: dark)",
      }),
    },
    async () => {
      const r = await collect(contextCollectors.preferences);
      assert.equal(r.colorScheme, "dark");
      assert.equal(r.reducedMotion, "no-preference");
      assert.equal(r.reducedData, null);
    },
  );
});
test("storage availability never reads user data, writes keys or opens databases", async () => {
  const handle = new Proxy(
    {},
    {
      get() {
        throw new Error("User storage content must not be read");
      },
    },
  );
  const win = {
    get localStorage() {
      throw new DOMException("Blocked", "SecurityError");
    },
    sessionStorage: handle,
    indexedDB: handle,
    caches: handle,
  };
  await globals(
    { window: win, navigator: { cookieEnabled: false, storage: handle } },
    async () => {
      const r = await collect(contextCollectors.storage);
      assert.equal(r.localStorage.status, "blocked");
      assert.deepEqual(r.sessionStorage, { status: "available", value: true });
      assert.equal(r.indexedDB.value, true);
      assert.equal(r.cookieEnabled.value, false);
    },
  );
});
test("codec queries never attach media, set sources, play or request devices", async () => {
  const queried: string[] = [];
  await globals(
    {
      document: {
        createElement(tag: string) {
          assert.ok(["audio", "video"].includes(tag));
          return {
            canPlayType(type: string) {
              queried.push(type);
              return type.includes("ogg") ? "" : "maybe";
            },
            set src(_value: string) {
              throw Error("No media sources allowed");
            },
          };
        },
      },
      MediaSource: undefined,
      MediaRecorder: undefined,
    },
    async () => {
      const r = await collect(platformCollectors.media);
      assert.equal(queried.length, 14);
      assert.equal(r.mediaSource.status, "unsupported");
      assert.equal(r.audio["audio/mpeg"], "maybe");
      assert.equal(r.video['video/ogg; codecs="theora"'], "");
    },
  );
});
test("client hints respect policy restrictions and preserve available low entropy values", async () => {
  await globals(
    {
      navigator: {
        userAgentData: {
          brands: [{ brand: "Test", version: "1" }],
          mobile: false,
          platform: "TestOS",
          async getHighEntropyValues(keys: string[]) {
            assert.ok(keys.includes("architecture"));
            return { brands: [] };
          },
        },
      },
    },
    async () => {
      const r = await collect(platformCollectors.clientHints);
      assert.equal(r.platform, "TestOS");
      assert.equal(r.highEntropy.status, "restricted");
      assert.equal(r.highEntropy.values.architecture, null);
    },
  );
  await globals(
    {
      navigator: {
        userAgentData: {
          platform: "TestOS",
          async getHighEntropyValues() {
            throw new DOMException("Denied", "NotAllowedError");
          },
        },
      },
    },
    async () => {
      const r = await collect(platformCollectors.clientHints);
      assert.equal(r.highEntropy.status, "blocked");
      assert.equal(r.platform, "TestOS");
    },
  );
});
test("fixed locale and math observations exclude wall-clock drift and remain JSON data", async () => {
  const locale = await collect(platformCollectors.locale);
  assert.equal(locale.dateTimeOptions.timeZone, "UTC");
  assert.match(locale.dateSample, /2020/);
  const first = await collect(platformCollectors.math),
    second = await collect(platformCollectors.math);
  assert.equal(canonicalize(first), canonicalize(second));
  assert.ok(
    Object.values(first).every(
      (v) =>
        typeof v === "string" || (typeof v === "number" && Number.isFinite(v)),
    ),
  );
});
test("WebGL 2 releases contexts on success and parameter errors", async () => {
  let released = 0,
    broken = false;
  const gl = {
    getParameter() {
      if (broken) throw new Error("driver failure");
      return 8;
    },
    getShaderPrecisionFormat() {
      return { precision: 23, rangeMin: 127, rangeMax: 127 };
    },
    getContextAttributes() {
      return {
        alpha: true,
        antialias: false,
        depth: true,
        stencil: false,
        premultipliedAlpha: true,
        preserveDrawingBuffer: false,
      };
    },
    getSupportedExtensions() {
      return ["Z_EXT", "A_EXT"];
    },
    isContextLost() {
      return false;
    },
    getExtension() {
      return {
        loseContext() {
          released++;
        },
      };
    },
  };
  await globals(
    {
      document: {
        createElement() {
          return {
            getContext(name: string) {
              assert.equal(name, "webgl2");
              return gl;
            },
          };
        },
      },
    },
    async () => {
      const result = await collect(graphicsCollectors.webgl2);
      assert.deepEqual(result.extensions, ["A_EXT", "Z_EXT"]);
      assert.equal(released, 1);
      broken = true;
      await assert.rejects(
        async () => graphicsCollectors.webgl2.collect(ctx()),
        /driver failure/,
      );
    },
  );
  assert.equal(released, 2);
});
const result = (signals: FingerprintResult["signals"]): FingerprintResult => ({
  schemaVersion: "1",
  sdkVersion: "0.3.0",
  collectedAt: "2026-01-01T00:00:00.000Z",
  durationMs: 1,
  signals,
});
const signal = (name: string, value: unknown) => ({
  name,
  category: "Test",
  status: "success" as const,
  value,
  durationMs: 1,
});
test("signature filtering excludes volatile context without changing default behavior", () => {
  const a = result([
      signal("browser", "stable"),
      signal("runtime", 1),
      signal("network", true),
    ]),
    b = result([
      signal("browser", "stable"),
      signal("runtime", 2),
      signal("network", false),
    ]);
  assert.notEqual(signature(a), signature(b));
  assert.equal(
    signature(a, { include: ["browser"] }),
    signature(b, { exclude: ["runtime", "network"] }),
  );
  assert.equal(
    signature(a, { include: ["browser", "runtime"], exclude: ["runtime"] }),
    signature(b, { include: ["browser"] }),
  );
});
test("detailed comparison warns on SDK/schema/collector mismatches and handles empty results", () => {
  const a = result([signal("browser", 1)]),
    b = {
      ...result([signal("browser", 1), signal("runtime", 2)]),
      sdkVersion: "0.2.0",
    };
  const report = compareDetailed(a, b);
  assert.equal(report.compatible, false);
  assert.deepEqual(
    report.warnings.map((w) => w.code),
    ["sdk-mismatch", "collector-mismatch"],
  );
  assert.equal(report.similarity, 0.5);
  assert.equal(report.missing, 1);
  assert.equal(compareDetailed(a, a).compatible, true);
  assert.equal(compareDetailed(result([]), result([])).similarity, null);
});
