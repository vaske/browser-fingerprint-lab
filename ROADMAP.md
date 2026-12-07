# Roadmap

## v0.1 · Research foundation (implemented)

- [x] Independent TypeScript SDK and eight collectors
- [x] React inspector and collector configuration
- [x] Local observation comparison, import/export
- [x] Hypothesis-led repeated collection experiments
- [x] Sample entropy and performance dashboard
- [x] Playwright reload runner with manifests
- [x] Python entropy, collisions, stability and latency analysis
- [x] SDK, browser and analysis tests; CI and methodology

## SDK release

- [x] Publish `@vaske/fingerprint-lab@0.1.0` on npm
- [x] Add ESM/CommonJS exports, TypeScript declarations and installed-tarball validation
- [x] Prepare repository metadata and CI for GitHub
- [x] Push the repository to GitHub
- [ ] Verify current GitHub CI before each release
- [ ] Choose a new SDK version after the next implemented milestone; do not republish 0.1.0

## SDK v0.2 · prepared, not published

- [x] Cancellation and cooperative timeout cleanup for custom collectors
- [x] Minimal, standard and extended presets; eight default collectors retained
- [x] Opt-in audio, typography and runtime collectors
- [x] Deterministic JSON validation, snapshots and bounded canonicalization
- [x] SSR-safe collection and installed-package Chromium/Firefox/WebKit checks
- [x] Native ESM, CJS and TypeScript consumer validation; compressed package budget
- [ ] Complete actual Safari/iOS and browser private-mode compatibility matrix
- [ ] Collect multi-device, restart and multi-day stability evidence
- [ ] Publish the reviewed 0.2.0 release after CI passes

## SDK v0.3 · coverage expansion (prepared, not published)

See [coverage audit](docs/sdk-coverage.md) for the original roadmap/recent proposal cross-check and limitations.

- [x] Preserve existing 4/8/11-collector presets; add explicit 24-collector comprehensive preset
- [x] Privacy, preferences, input, locale, codecs, WebGL 2, storage availability and Client Hints
- [x] CSS/math implementation observations, network/viewport context, exposed plugin metadata
- [x] Per-collector scope/role/cost metadata; explicit signature include/exclude policies
- [x] Comparison compatibility warnings for schema/SDK/collector-set mismatches
- [x] Unit coverage for blocked storage, policy-restricted hints, codecs and GPU cleanup
- [x] Installed-tarball checks for comprehensive collection in three engines
- [ ] Validate actual Safari/iOS/private modes and independent-device stability/correlation
- [ ] Review and publish 0.3.0 after GitHub CI passes

## Infrastructure · after SDK milestone

- [ ] Go API with schema validation, limits, auth, logging and OpenAPI
  - Acceptance: opt-in ingestion and experiment endpoints; unauthorized requests rejected; oversized and malformed payloads rejected; no raw IP or fingerprint values in logs.
  - Acceptance: integration tests against PostgreSQL and a documented OpenAPI contract before connecting the dashboard.
- [ ] PostgreSQL JSONB migrations, experiment configuration and labels
- [ ] Explicit informed consent, withdrawal and retention workflow
- [ ] Authorized research queries and approved dataset exports
- [ ] Docker Compose deployment

## Extended research

- [x] Audio, typography and runtime collectors (explicit opt-in)
- [ ] Multiple independent browser/OS environments
- [ ] Browser/computer restart and multi-day protocols
- [ ] Controlled manual versus automation ground truth and classifier evaluation
- [ ] Confidence intervals and sensitivity analysis
- [ ] Reproducible figures and research paper

## Publication (requires actual study and release authorization)

- [ ] Public demo deployment
- [ ] Versioned GitHub release
- [ ] Zenodo archive and technical article
