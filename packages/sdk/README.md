# @vaske/fingerprint-lab

A dependency-free browser signal SDK for reliability research. Collection starts only when you call it. No transport, cookies, persistent storage, automatic collection, or persistent identifiers.

## Install

```sh
npm install @vaske/fingerprint-lab
```

This checkout prepares **0.2.0**. Install from npm after that version is published to use the new features below; see CHANGELOG.md for migration details. ESM, CommonJS and format-specific TypeScript declarations are included.

## Collect explicitly

```ts
import {
  FingerprintLab,
  compare,
  digest,
  signature,
} from "@vaske/fingerprint-lab";

const lab = new FingerprintLab({ preset: "standard", timeoutMs: 2000 });
// Call in response to a deliberate user action.
const first = await lab.collect();
const second = await lab.collect();
console.log(first.signals);
console.log(compare(first, second));
const observationHash = await digest(signature(first));
```

Use a bundler for npm imports, or serve `dist/index.js` and its relative modules as native ES modules. CommonJS is available through `require('@vaske/fingerprint-lab')`. Importing and constructing a lab is safe in SSR. Calling browser collectors without `window` and `document` returns unsupported observations; custom collectors can still run. Web Crypto hashing requires HTTPS or localhost.

## Configuration and presets

| Preset                       | Collectors                                        |
| ---------------------------- | ------------------------------------------------- |
| `minimal`                    | browser, display, hardware, environment           |
| `standard` (default)         | minimal + canvas, webgl, capabilities, automation |
| `extended` (explicit opt-in) | standard + audio, fonts, runtime                  |

An explicit `collectors` array overrides the preset. `collectors: []` collects nothing.

```ts
const lab = new FingerprintLab({
  collectors: ["browser", "canvas", "audio"],
  timeoutMs: 5000,
});
```

The eight standard collectors remain the default. `collectorNames` lists all eleven available names; `defaultCollectorNames` lists the eight defaults. `presets` exposes frozen configurations.

| Collector      | Observations / limitations                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------ |
| `browser`      | User agent, languages, platform, cookie capability; may be reduced or overridden                       |
| `display`      | Screen dimensions, available dimensions, depth, pixel ratio; changes with scaling/monitors             |
| `hardware`     | Logical cores, optional memory, touch points; coarse or masked                                         |
| `environment`  | Locale and time zone; configurable rather than identity                                                |
| `canvas`       | Hash of a fixed generic-font drawing (`text-arc-v2`); rendering/privacy noise may change it            |
| `webgl`        | Renderer, vendor, version, texture limit; extensions may be masked or unavailable                      |
| `capabilities` | API presence, not proof of functional support                                                          |
| `automation`   | `navigator.webdriver`, an indicator rather than a classifier                                           |
| `audio`        | Hash of a 4096-frame offline triangle/compressor render; no playback, microphone or permissions        |
| `fonts`        | Widths for ten candidate families against generic fallbacks; not a definitive installed-font inventory |
| `runtime`      | Seven bounded integer-loop timing samples; intentionally variable performance data, not identity       |

Font measurement skips all page-defined web font families and never calls `FontFaceSet.load`. Null widths mean measurement was skipped. A width matching a fallback cannot prove that a font is absent. Audio rendering may be blocked or normalized by privacy controls. Runtime samples depend on scheduling, JIT, load and timer precision: leave this collector out of stable signatures.

## Result contract

```ts
interface FingerprintResult {
  schemaVersion: "1";
  sdkVersion: string;
  collectedAt: string; // UTC ISO timestamp
  durationMs: number;
  signals: SignalResult[];
}
interface SignalResult<T = unknown> {
  name: string;
  category: string;
  value: T | null;
  status: "success" | "unsupported" | "error";
  durationMs: number;
  error?: string;
}
```

Every configured collector appears once, in configuration order. Missing optional attributes use null. An unavailable whole API is unsupported. Collector exceptions, invalid values and timeouts are errors; remaining collectors proceed. Timings include validation and orchestration overhead. Errors and unavailable observations must not be interpreted as bot evidence.

## Cancellation and cleanup

```ts
import { CollectionAbortedError } from "@vaske/fingerprint-lab";
const controller = new AbortController();
const pending = lab.collect({ signal: controller.signal });
controller.abort();
try {
  await pending;
} catch (error) {
  if (error instanceof CollectionAbortedError) {
    // Collection was cancelled; no partial observation is returned.
  } else {
    throw error;
  }
}
```

Cancellation rejects the whole call with `CollectionAbortedError` (`name: 'AbortError'`) and stops starting further collectors. A timeout records a per-signal error and proceeds. Both abort the active custom collector's context signal. Listener/timer cleanup is handled by the SDK. Timers cannot interrupt synchronous work, and JavaScript cannot forcibly cancel an arbitrary promise; custom collectors must cooperate with the signal. Concurrent calls have independent cancellation and results.

## Custom collectors

```ts
import {
  FingerprintLab,
  UnsupportedSignalError,
  type SignalCollector,
} from "@vaske/fingerprint-lab";

const custom: SignalCollector = {
  name: "example",
  category: "Research",
  async collect({ signal }) {
    if (signal.aborted) throw signal.reason;
    if (!("someAPI" in navigator)) {
      throw new UnsupportedSignalError("Example API unavailable");
    }
    // Use signal to stop your async work and release resources on abort.
    return { available: true };
  },
};
const result = await new FingerprintLab({ collectors: [custom] }).collect();
```

Existing zero-argument collectors still work. Names/categories must be nonempty and names unique. Results snapshot values to prevent later mutation. Return finite JSON data: null, booleans, strings, finite numbers, dense arrays and plain objects. Undefined, NaN, Infinity, BigInt, cycles, symbols, class instances, accessors and named array properties are rejected. Canonicalization is bounded to 100 nested levels and 100,000 visited values; inputs beyond these limits become collector errors.

## Comparison and hashing

- `compare(a, b)` returns `unchanged`, `changed` or `missing` per name. It compares status and value, excluding timing and timestamps.
- `signature(result)` produces canonical signal data sorted by name. It excludes SDK/schema versions: ensure matching versions and configurations before interpreting equality.
- `canonicalize(value)` uses locale-independent UTF-16 key ordering and preserves array order. It rejects nonportable values.
- `digest(value)` hashes canonical JSON with SHA-256. Strings include their JSON quotes; this is not a raw-byte hashing function.
- `isFingerprint(value)` checks schema shape, finite JSON values and valid UTC timestamps; it returns false rather than throwing for invalid inputs.

## Browser validation and limits

The installed npm tarball is exercised against Playwright Chromium, Firefox and WebKit: defaults, extended collectors, blocked canvas APIs, missing secure-context hashing, cancellation, ESM/CJS and TypeScript consumer resolution. These are bundled test engines, not certification of every branded browser/version, actual Safari, iOS or private-mode configuration. Longitudinal/restart stability and population uniqueness remain research questions.

Hashes are not anonymous identifiers, and matches are not proof of identity. Obtain informed consent before sharing observations. This SDK does not implement uploads, cross-site tracking, behavioral collection or a production bot classifier. MIT licensed.
