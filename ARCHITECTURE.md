# Architecture

`packages/sdk` is a dependency-free browser TypeScript library. Types, core orchestration, normalization, comparison and collectors are separate modules. The standard preset retains eight collectors; extended explicitly adds audio, typography and runtime. Collectors run sequentially so timings represent isolated synchronous work and one collector's errors cannot reject the whole result. Canvas output is hashed locally; WebGL contexts are released after inspection. No SDK storage or transport layer exists.

`apps/dashboard` is a React + Vite application. The session owns observations in memory. Derived comparison and analytics use the actual collected/imported values. Local JSON is the interchange boundary. The SDK bridge at `/src/sdk.ts` is a development-server module used by the research runner, not a production ingestion endpoint.

`research/experiments` invokes Playwright against the Vite server to collect page-reload observations in a controlled headless context. It records manifests alongside datasets. `research/analysis` uses Python's standard library for deterministic descriptive summaries. CI exercises SDK, browser flow and known statistical fixtures.

No Go service, database, remote dataset or persistent identity is required for this milestone. Those components remain separately scoped in ROADMAP.md.

Each collection owns its timers and abort listeners. Timeouts abort a per-collector signal and yield an error observation. Caller cancellation rejects the call, starts no further collectors, and returns no partial fingerprint. Custom work must cooperate to stop; no JS timeout can preempt synchronous work. Native ESM distribution consists of an entrypoint and relative modules, alongside a separate CJS build.
