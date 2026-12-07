# Technical specification · SDK v0.3

Build an independent TypeScript SDK, local React inspector and reproducible research pipeline before implementing ingestion infrastructure.

## Data contract

`FingerprintResult` includes `schemaVersion`, `sdkVersion`, `collectedAt`, total `durationMs`, and `signals`. Each signal has a unique `name`, `category`, JSON-compatible `value`, nonnegative `durationMs`, and `success | unsupported | error` status. Failures must not prevent subsequent collectors. Missing optional attributes use null; an unavailable whole API is unsupported. Signal errors carry an explanation, excluded from identity comparisons.

Canonical comparison sorts object keys and collector names using locale-independent UTF-16 ordering, preserves array order, and excludes timing, versions and timestamps. Compare like SDK/schema/configuration versions in research. SHA-256 of canonical values is a convenience, not an identity or anonymity guarantee.

## Product acceptance criteria

- No collection before explicit action, no automatic transmission or local persistence.
- Configurable collectors; inspect raw values, statuses and timings.
- Compare two observations, with absent signals distinguished from changed signals.
- Repeat collection with a predeclared hypothesis and environment label.
- Import validated JSON, export SDK results and dataset envelopes.
- Show statistics calculated from observations only, with sample limitations.
- Controlled runner records engine/configuration metadata and exports local JSON.

## Deferred infrastructure

A future Go API will validate schemas, enforce payload/rate limits and require authorization for research/admin endpoints. PostgreSQL JSONB will store consented observations with experiment metadata and retention controls. Upload, consent, deletion and approved dataset publication require a separate implementation and review; the current UI makes no such requests.

## SDK release contract

The package is `@vaske/fingerprint-lab`, distributed as ESM and CommonJS with format-specific TypeScript resolution. Signal values must be finite JSON data; custom collectors returning nonportable values produce isolated errors. Results snapshot custom values. A configurable 2000 ms asynchronous per-collector deadline bounds hangs; it cannot interrupt synchronous work. Timeout and caller cancellation abort a per-collector context signal for cooperative cleanup; caller cancellation rejects the whole call without returning partial data. `UnsupportedSignalError` is public for custom collectors. Publication checks use the packed tarball in a separate consumer project.

## v0.2 collection behavior

Standard defaults remain eight collectors. Minimal selects four passive browser/environment collectors; extended explicitly adds audio, fonts and runtime. Runtime is performance data and should be excluded from stability signatures. Audio is bounded offline rendering with no output device or permission requests. Font widths indicate distinguishability from fallbacks, not confirmed installation; page-defined web fonts are skipped. Canvas v2 uses a generic font to avoid host-page font downloads, so old and new hashes are not comparable.

Canonicalization rejects extra array properties and caps nesting/visited nodes. UTC import dates must round-trip without calendar normalization. Browser collectors outside a window/document environment report unsupported. The schema remains version 1; consumers must additionally stratify by SDK version and collector configuration.

## v0.3 broad coverage

The comprehensive preset explicitly includes all 24 built-ins. Existing minimal/standard/extended sets stay at 4/8/11. Browser state remains separate from origin/page context in collectorMetadata. Privacy signals do not imply consent. Storage reports handle/API availability without reading keys or opening/writing databases. Media probing uses capability queries, never sources or device/permission requests. Client Hints retain low-entropy values when policy denies high-entropy data. Fixed UTC locale samples and deterministic math values avoid wall-clock drift; network/viewport/runtime are contextual or variable.

Signature filters preserve existing default output and let callers choose included/excluded names. compareDetailed preserves raw comparisons while warning about incompatible schema, SDK or collector sets. Schema remains 1. No persistence or transmission is added; application integrations choose a destination independently of our dashboard/API.
