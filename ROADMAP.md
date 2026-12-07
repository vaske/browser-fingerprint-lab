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
- [ ] Push the repository and verify GitHub CI
- [ ] Choose a new SDK version after the next implemented milestone; do not republish 0.1.0

## Infrastructure · next milestone

- [ ] Go API with schema validation, limits, auth, logging and OpenAPI
  - Acceptance: opt-in ingestion and experiment endpoints; unauthorized requests rejected; oversized and malformed payloads rejected; no raw IP or fingerprint values in logs.
  - Acceptance: integration tests against PostgreSQL and a documented OpenAPI contract before connecting the dashboard.
- [ ] PostgreSQL JSONB migrations, experiment configuration and labels
- [ ] Explicit informed consent, withdrawal and retention workflow
- [ ] Authorized research queries and approved dataset exports
- [ ] Docker Compose deployment

## Extended research

- [ ] Audio, typography and runtime collectors
- [ ] Multiple independent browser/OS environments
- [ ] Browser/computer restart and multi-day protocols
- [ ] Controlled manual versus automation ground truth and classifier evaluation
- [ ] Confidence intervals and sensitivity analysis
- [ ] Reproducible figures and research paper

## Publication (requires actual study and release authorization)

- [ ] Public demo deployment
- [ ] Versioned GitHub release
- [ ] Zenodo archive and technical article
