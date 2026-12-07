# @vaske/fingerprint-lab

A dependency-free, local-first browser signal SDK for reliability research. Collect explicitly, inspect values and availability, compare observations. No requests, cookies, storage, automatic collection or persistent identifiers.

## Install

```sh
npm install @vaske/fingerprint-lab
```

## Collect

```ts
import { FingerprintLab, compare, digest, signature } from '@vaske/fingerprint-lab';

// Call after a deliberate user action. Import and construction collect nothing.
const lab = new FingerprintLab({
  collectors: ['browser', 'display', 'hardware', 'environment', 'canvas', 'webgl'],
  timeoutMs: 2000,
});
const first = await lab.collect();
const second = await lab.collect();
console.log(first.signals);
console.log(compare(first, second));
const observationHash = await digest(signature(first));
```

ES modules, CommonJS (`require('@vaske/fingerprint-lab')`) and TypeScript declarations are included. Browser collectors require a browser DOM. Import is safe in server/SSR code; call collection in the browser. Canvas hashing and `digest` require Web Crypto in a secure context (HTTPS or localhost). No React or backend is needed. Use a bundler for npm imports or serve `dist/index.js` as a native ES module.

## Collectors

The default configuration includes all eight:

| Name | Observations |
| --- | --- |
| `browser` | User agent, languages, platform, cookie capability |
| `display` | Screen dimensions, available dimensions, depth, pixel ratio |
| `hardware` | Logical cores, optional memory, touch points |
| `environment` | Locale and time zone |
| `canvas` | SHA-256 of a fixed 2D drawing |
| `webgl` | Renderer, vendor, version and texture limit |
| `capabilities` | Presence of browser APIs |
| `automation` | `navigator.webdriver`, an indicator rather than a classifier |

Use `collectors: []` for no collectors. Each result includes `name`, `category`, `value`, `status` (`success`, `unsupported`, `error`), `durationMs`, and an optional error description. Results include schema version `1`, SDK version, collection timestamp and total duration. Optional missing attributes use null; unavailable whole APIs are unsupported. Other failures are errors and do not stop subsequent collectors.

## Custom collectors

```ts
import { FingerprintLab, UnsupportedSignalError, type SignalCollector } from '@vaske/fingerprint-lab';

const custom: SignalCollector = {
  name: 'example',
  category: 'Research',
  async collect() {
    if (!('someAPI' in navigator)) {
      throw new UnsupportedSignalError('Example API unavailable');
    }
    return { available: true };
  },
};
const result = await new FingerprintLab({ collectors: [custom] }).collect();
```

Return finite JSON data: null, booleans, strings, finite numbers, arrays and plain objects. Undefined, NaN, Infinity, BigInt, cycles, class instances and accessors are rejected as collector errors. Results snapshot values so later mutation cannot change an observation. Collector names must be unique and nonempty.

`timeoutMs` bounds each asynchronous collector (default 2000 ms). Timeout is reported as an error and remaining collectors proceed. Timers cannot interrupt synchronous work, and a timed-out collector's underlying task is not cancelled; custom collectors must clean up their own resources.

## Comparison and validation

- `compare(a, b)` returns `unchanged`, `changed` or `missing` for each collector. Status and value are compared; timing and timestamps are excluded.
- `signature(result)` returns canonical signal data sorted by collector name. Compare matching schemas, SDK versions and configurations in studies.
- `canonicalize(value)` returns deterministic JSON with locale-independent UTF-16 key ordering. Array order is significant. It rejects non-JSON data.
- `digest(value)` returns the SHA-256 of canonical JSON. A string is encoded as a JSON string, not raw UTF-8 text.
- `isFingerprint(value)` safely checks an imported observation's shape and JSON values.
- `collectorNames` and `SDK_VERSION` are exported alongside TypeScript interfaces.

## Interpretation and privacy

Browser privacy settings can mask, alter or block values. Unsupported signals and exposed automation indicators do not prove bot activity. Repeated observations from one environment do not establish population uniqueness. A matching hash is not proof of identity, and hashing is not anonymization. Handle exports as potentially identifying data and obtain explicit informed consent before transmitting anything. This library provides no transport or production bot classifier.

Version 0.1 is an initial research release. Cross-restart and longitudinal stability require controlled studies; they are not guaranteed by the SDK. MIT licensed.
