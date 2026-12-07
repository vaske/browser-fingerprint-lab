# @vaske/fingerprint-lab

A dependency-free browser signal SDK for reliability research. Collection starts only when you call it. No transport, cookies, persistent storage, automatic collection, or persistent identifiers.

## Install

```sh
npm install @vaske/fingerprint-lab
```

This checkout prepares **0.3.0**. Install from npm after that version is published to use the new features below; see CHANGELOG.md for migration details. ESM, CommonJS and format-specific TypeScript declarations are included.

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

| Preset                            | Collectors                                        |
| --------------------------------- | ------------------------------------------------- |
| `minimal`                         | browser, display, hardware, environment           |
| `standard` (default)              | minimal + canvas, webgl, capabilities, automation |
| `extended` (explicit opt-in)      | standard + audio, fonts, runtime                  |
| `comprehensive` (explicit opt-in) | all 24 collectors                                 |

An explicit `collectors` array overrides the preset. `collectors: []` collects nothing.

```ts
const lab = new FingerprintLab({
  collectors: ["browser", "canvas", "audio"],
  timeoutMs: 5000,
});
```

The eight standard collectors remain the default. `collectorNames` lists all 24 available names; `defaultCollectorNames` lists the eight defaults. `presets` exposes frozen configurations.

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

## Comprehensive fingerprint observations

```ts
import {
  FingerprintLab,
  collectorMetadata,
  signature,
  digest,
  compareDetailed,
} from "@vaske/fingerprint-lab";
const lab = new FingerprintLab({ preset: "comprehensive", timeoutMs: 5000 });
const result = await lab.collect(); // all 24, each with its own availability/status/timing
console.log(result.signals, collectorMetadata);

// Choose your policy explicitly: volatile context is usually unhelpful in a repeatability signature.
const selected = signature(result, {
  exclude: ["runtime", "network", "viewport", "storage"],
});
const hash = await digest(selected);
const next = await lab.collect();
const report = compareDetailed(result, next);
console.log(report.compatible, report.warnings, report.similarity);
```

Additional collectors beyond `extended`:

| Name          | Observations                                                                          | Interpretation                                                       |
| ------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `privacy`     | Exposed GPC/DNT preferences, per-field availability                                   | Not consent; DNT is deprecated                                       |
| `preferences` | Color scheme, motion/contrast, forced/inverted colors, reduced data/transparency      | Changes with user settings                                           |
| `input`       | Touch/pointer/hover capability queries                                                | Hybrid devices can expose multiple inputs                            |
| `locale`      | Fixed UTC date/number samples, calendar, numbering system, collation and plural rules | No current-time or DST drift                                         |
| `webgl2`      | Renderer, limits, shader precision, extensions, attributes                            | Can be masked/blocked; context released after reading                |
| `media`       | 14 audio/video codec probes plus MediaSource/recorder support                         | No sources, playback, DRM or device access                           |
| `storage`     | API/handle availability; nested available/blocked/unsupported/error states            | No keys read, writes, ID creation, database opens or quota estimates |
| `clientHints` | Available UA brands/platform/model/architecture/version/form-factor hints             | Browser policy can restrict high-entropy values                      |
| `css`         | Feature/selector support and display gamut                                            | Feature presence only                                                |
| `math`        | 24 fixed floating-point function values                                               | Numerical implementation rather than speed                           |
| `network`     | Exposed online/type/downlink/RTT/save-data                                            | Variable context; no requests or IP inspection                       |
| `viewport`    | Window/visual dimensions, scale, orientation                                          | Page-dependent and variable                                          |
| `plugins`     | Exposed plugin/MIME metadata                                                          | Often a fixed PDF-only compatibility list                            |

`collectorMetadata[name]` exposes `category`, `scope` (`browser`, `origin`, `page`), `role` (`configuration`, `context`, `performance`) and `cost` (`low`, `rendering`, `timing`). These labels are not measured uniqueness or stability estimates. Client-hint high-entropy responses distinguish `available`, `restricted`, `blocked` and `unsupported`; returned keys are recorded. Missing hints remain null; the SDK never tries to bypass policy.

Only enable what you need. More values can increase sensitivity, latency and noise without increasing independent distinguishing information. Inspect and obtain informed consent before sending observations elsewhere. The default signature still includes everything; filters are an explicit integration decision, and empty filtered signatures do not identify anything.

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

- `compareDetailed(a, b)` adds `compatible`, schema/SDK/collector-set warnings, counts and a union-based unchanged fraction (`null` for empty observations). It cannot validate custom collector recipes or establish identity.
- `compare(a, b)` returns `unchanged`, `changed` or `missing` per name. It compares status and value, excluding timing and timestamps.
- `signature(result, { include?, exclude? })` produces canonical signal data sorted by name. It excludes SDK/schema versions: ensure matching versions and configurations before interpreting equality.
- `canonicalize(value)` uses locale-independent UTF-16 key ordering and preserves array order. It rejects nonportable values.
- `digest(value)` hashes canonical JSON with SHA-256. Strings include their JSON quotes; this is not a raw-byte hashing function.
- `isFingerprint(value)` checks schema shape, finite JSON values and valid UTC timestamps; it returns false rather than throwing for invalid inputs.

## Browser validation and limits

The installed npm tarball is exercised against Playwright Chromium, Firefox and WebKit: defaults, extended collectors, blocked canvas APIs, missing secure-context hashing, cancellation, ESM/CJS and TypeScript consumer resolution. These are bundled test engines, not certification of every branded browser/version, actual Safari, iOS or private-mode configuration. Longitudinal/restart stability and population uniqueness remain research questions.

Hashes are not anonymous identifiers, and matches are not proof of identity. Obtain informed consent before sharing observations. This SDK does not implement uploads, cross-site tracking, behavioral collection or a production bot classifier. MIT licensed.

## Storage and use without the dashboard

Install the SDK on your own website. The dashboard and our future API are optional. `collect()` returns plain JSON data; it does not save it. Your integration selects the storage destination:

```ts
const observation = await new FingerprintLab({
  preset: "comprehensive",
}).collect();
// Application code, only after the participant consents to submission:
await fetch("/api/observations", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(observation),
});
```

Your backend can persist it to PostgreSQL, object storage, a file or another database. For local experiments, download JSON or explicitly persist it in your app's own storage. Do not put database passwords or service secrets in browser code. No SDK storage/transport adapter is implemented in this release; the `storage` collector merely reports availability. The SDK remains useful with no backend and no account in our application.
