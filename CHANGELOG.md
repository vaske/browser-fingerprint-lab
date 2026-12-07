# Changelog

Changes to the SDK and research workspace are tracked separately from published artifacts.

## Unreleased · SDK 0.3.0

- Add an explicit comprehensive preset with 24 collectors while preserving the existing 4/8/11 presets.
- Add privacy/preferences/input/locale, media codecs, WebGL 2, Client Hints, CSS/math, read-only storage availability, network/viewport context and exposed plugin metadata.
- Add frozen collector scope/role/cost metadata, signature include/exclude filters and detailed comparison compatibility warnings.
- Preserve no-transmission/no-persistence behavior and document independent website/back-end integrations.
- Reconcile roadmap coverage, expand unit tests and exercise comprehensive collection from the installed tarball in Chromium, Firefox and WebKit.

## SDK 0.2.0 · repository milestone

- Add minimal/standard/extended presets and opt-in offline audio, font-width and bounded runtime collectors.
- Add cancellation with `CollectionAbortedError` and cooperative abort signals for custom collector timeout cleanup.
- Split SDK internals into types, core, normalization, comparison and collector modules.
- Treat browser collection outside a DOM as unsupported; harden array serialization, invalid dates and thrown error handling.
- Test the installed tarball in Chromium, Firefox and WebKit, including blocked APIs and insecure contexts; enforce a 30 KiB compressed budget.
- Preserve the eight default collectors; `collectorNames` now includes all eleven and `defaultCollectorNames` exposes defaults.
- **Migration:** canvas now uses a generic font (`text-arc-v2`) to avoid triggering page-defined Arial downloads. Old/new canvas hashes differ. New stricter JSON/date validation rejects previously accepted lossy inputs. Native ESM users must serve the relative modules alongside `dist/index.js`. Runtime collector data is intentionally variable.

## SDK 0.1.1 · repository milestone

- Fix CITATION.cff by adding required author metadata, repository links and the matching SDK version.
- Validate CFF metadata in CI.

- GitHub repository metadata, contributor setup and CI validation.
- Document the initial 0.1.0 release and deliberate release process.

## SDK 0.1.0

Initial npm release: [@vaske/fingerprint-lab](https://www.npmjs.com/package/@vaske/fingerprint-lab/v/0.1.0).

- Standalone browser signal collection and local comparison.
- ESM/CommonJS exports and TypeScript declarations.

The registry artifact is immutable. Repository metadata and documentation added after publication will appear in a future package version.
