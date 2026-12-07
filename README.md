# Fingerprint Lab

A local-first, open-source research workspace for measuring browser signal reliability. Standalone TypeScript SDK, React inspector, controlled Playwright experiments, and Python analysis. MIT licensed.

**Current checkout prepares SDK v0.3.0 (not yet published):** 24 available collectors with eight defaults and an explicit comprehensive preset, cancellation and cooperative cleanup, presets, cross-engine package validation. The research workspace provides explicit collection, raw signal inspection, per-collector timings/status, comparison, repeated experiments, local JSON import/export, empirical entropy and latency, an experiment CLI with manifests, and descriptive Python analysis. No server, database, uploads, persistent browser storage, or published population claims.

## Install the SDK

[`@vaske/fingerprint-lab@0.1.0`](https://www.npmjs.com/package/@vaske/fingerprint-lab/v/0.1.0) is published on npm.

```sh
npm install @vaske/fingerprint-lab
```

```ts
import { FingerprintLab } from "@vaske/fingerprint-lab";

// Call after a deliberate user action in a browser.
const result = await new FingerprintLab().collect();
console.log(result.signals);
```

The SDK works independently of the dashboard. The new 0.3.0 features described in this checkout require publishing that version; the npm install command follows the registry’s current latest release. See the [SDK reference](packages/sdk/README.md) for configuration, custom collectors, comparison and privacy limitations. Repository changes after the initial release will ship in a new version; published versions are immutable.

## Run locally

Requirements: Node.js 24, pnpm 10.28.2, Python 3.10+ for analysis.

```sh
pnpm install
pnpm dev
```

Open http://127.0.0.1:5173. Click **Collect fingerprint**. Expand a signal using its timing/arrow button to inspect the value. Deselect collectors before collecting to change configuration. Nothing is collected on page load.

1. Collect twice. In **Comparison**, choose both observations. Inspect changes; collection timestamps and timings do not affect equality.
2. In **Experiments**, create a hypothesis, label the environment, and run 2–20 same-page collections. Export experiment results with their configuration.
3. In **Analytics**, inspect entropy and latency computed from the session sample. Zero entropy is expected for a constant signal in one environment; it does not prove a signal has no information in a broader population.
4. In **Dataset explorer**, export all observations before refresh. Re-import the JSON later. Import accepts a single SDK result, an observation envelope, or an array of either. Experiment exports with an `observations` array are also accepted.
5. Use **Clear session data**, or refresh, to discard memory-held observations. Delete exported files separately if needed.

## Validate the implementation

```sh
pnpm check
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:package
pnpm test:browser
python3 -m unittest discover -s research/analysis -p 'test_*.py'
```

The tests cover collector failure isolation and timeouts, JSON safety, canonicalization, comparison/status semantics, import validation, opt-in collection, no mutation requests during collection, experiment execution, exports, and known entropy/stability distributions. The package check installs the actual tarball and validates ESM, CommonJS, both TypeScript consumers and Chromium collection; `pnpm test:package:all` extends this to Firefox and WebKit. Browser UI tests use temporary port 5189. Browser results depend on the actual browser and privacy settings; there is no fixed expected fingerprint hash.

## Run a controlled experiment

Keep `pnpm dev` running in another terminal.

```sh
pnpm experiment --browser chromium --runs 10 --environment chromium-my-machine-default
python3 research/analysis/analyze.py research/datasets/observations.json --output research/datasets/report.json
```

A manifest accompanies the dataset. See [experiment instructions](research/experiments/README.md). Compare repeated reloads first, then collect after browser restarts and in different browsers. Report changed values, unavailable signals, and sample counts. Claims about uniqueness require independent environments and a suitable study design, not repeated snapshots of one device.

## Standalone SDK

The SDK has no React dependency and performs no network or storage operations. `pnpm build` creates `packages/sdk/dist` with ES modules, CommonJS and TypeScript declarations. Version 0.1.0 is published on npm.

```ts
import { FingerprintLab } from "@vaske/fingerprint-lab";
const result = await new FingerprintLab({
  collectors: [
    "browser",
    "display",
    "hardware",
    "environment",
    "canvas",
    "webgl",
  ],
}).collect();
```

Custom collectors implement `{ name, category, collect() }`. Every run produces a versioned result with availability, errors, and duration for each collector. Browser-only collectors require a DOM and secure context for Web Crypto. Unsupported APIs remain explicit observations. The automation collector reports `navigator.webdriver`; it is not a classifier.

## Research & project design

- [Technical specification](SPEC.md)
- [Methodology and hypotheses](RESEARCH.md)
- [Architecture](ARCHITECTURE.md)
- [Milestones](ROADMAP.md)
- [Privacy](docs/privacy.md)
- [Signal reference](docs/signal-reference.md)
- [SDK roadmap coverage audit](docs/sdk-coverage.md)
- [npm release instructions](docs/npm-release.md)

Go ingestion, PostgreSQL, consented uploads, approved datasets, audio/font/runtime collectors, classification, Docker deployment, and publication are future milestones. No scientific results are fabricated or bundled as real observations. Do not commit identifying raw datasets.
