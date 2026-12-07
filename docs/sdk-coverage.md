# SDK coverage audit · 0.3.0 candidate

This reconciles the original roadmap with the signal additions discussed after 0.2. The implemented registry contains **24 collectors**. This is coverage, not evidence that every signal is independent, stable or useful for identifying a device.

## Original roadmap

| Roadmap area                            | Before this update  | 0.3 outcome                                                                   |
| --------------------------------------- | ------------------- | ----------------------------------------------------------------------------- |
| Browser, display, hardware, environment | Implemented         | Preserved unchanged as standard defaults                                      |
| Canvas and WebGL                        | Implemented         | Preserved; separate WebGL 2 capabilities added                                |
| Supported APIs                          | Implemented         | Separate CSS and codec matrices added                                         |
| Audio                                   | Implemented, opt-in | Preserved offline rendering                                                   |
| Typography                              | Implemented, opt-in | Preserved candidate-family measurement and web-font exclusion                 |
| Runtime                                 | Implemented, opt-in | Preserved timing; separate deterministic math observations added              |
| Controlled automation indicators        | Implemented         | Preserved webdriver observation; no classifier claims                         |
| Behavioral interactions                 | Not implemented     | Deferred: needs a separately consented session lifecycle and protocol         |
| Statistical/ML risk scoring             | Not implemented     | Deferred: requires labeled independent observations and evaluated error rates |
| Real-browser longitudinal study         | Not completed       | Still outstanding; engine tests are not study results                         |
| Go/API persistence                      | Deferred            | Still deferred; SDK remains independent                                       |

## Recent signal proposals and implementation

| Proposal                 | Collector     | What is collected                                                                     | Important limit                                                    |
| ------------------------ | ------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Privacy preferences      | `privacy`     | Exposed GPC and DNT with per-field availability                                       | DNT is deprecated; neither missing nor false means consent         |
| Browser preferences      | `preferences` | Color scheme, reduced motion/data/transparency, contrast, forced/inverted colors      | Preferences change; null means no supported matching value         |
| Input capabilities       | `input`       | Pointer, hover, any-pointer, touch event presence and touch-point count               | Hybrid input devices can expose multiple modes                     |
| Locale and formatting    | `locale`      | Calendar/numbering/date/number/collation/plural options and fixed formatting samples  | Uses a fixed 2020 instant and UTC, not current time/DST            |
| Graphics detail          | `webgl2`      | Limits, shader precision, extensions, context attributes and renderer info            | Masking, driver changes and context loss affect availability       |
| Media support            | `media`       | 14 MIME/codec probes, MediaSource and recorder capability matrices                    | `maybe` is retained; no guarantee of smooth playback               |
| Storage support          | `storage`     | Read-only handle/API availability and cookie capability                               | Origin/policy dependent; not a write test or private-mode detector |
| Client hints             | `clientHints` | Low-entropy data and available requested architecture/version/model/form-factor hints | Browser/Permissions Policy can omit or deny high-entropy hints     |
| CSS implementation       | `css`         | Feature/selector support and exposed display gamut                                    | Presence is not implementation correctness                         |
| Numerical implementation | `math`        | 24 fixed floating-point function results                                              | Often correlated with browser engine; not timing                   |
| Network context          | `network`     | Exposed online/effective type/downlink/RTT/save-data                                  | Variable, coarse, optional; no IP lookup or requests               |
| Viewport context         | `viewport`    | Window/visual viewport, scale and orientation                                         | Page/window context, not durable device identity                   |
| Legacy plugin surface    | `plugins`     | Exposed plugin and MIME-type metadata                                                 | Modern browsers often return fixed PDF-only lists                  |

## Collection policy

- `minimal`: 4 existing passive collectors.
- `standard`: 8 existing default collectors.
- `extended`: the existing 11, including audio/fonts/runtime.
- `comprehensive`: all 24; explicitly selected by the integrator.
- Explicit collector arrays override a preset, including an empty array.

All collection requires an explicit call. No network, device/media permission prompts, storage writes, cookie inspection, installed application enumeration, browsing history, behavioral hooks or persistent identifiers are introduced. Client hints respect browser policy; there is no fallback intended to bypass it.

`collectorMetadata` describes scope, role and cost; these are engineering descriptions, not measured entropy or stability scores. `compareDetailed` reports schema, SDK and collector-set mismatches. Signature include/exclude lists let integrators keep network, runtime, viewport and origin-dependent state out of their chosen fingerprint. Default signature behavior still includes every observation supplied to it. Compare matching recipes and configurations and do not use an empty filtered signature as an identifier.

## Validation and remaining work

Validate the actual installed tarball in Chromium, Firefox and WebKit. Check unavailable APIs, policy-restricted hints, blocked storage, unchanged existing presets, context cleanup, no storage mutation, and no requests other than SDK module loading. Unit tests pin known query behavior and protect against accidental media/device/storage operations.

Before population or production identity claims: test actual Safari/iOS and private modes; collect independent devices, restarts and multi-day sessions; measure per-field availability, entropy, correlation, collisions and stability. More fields alone do not answer those questions.

API references: [Client Hints](https://developer.mozilla.org/en-US/docs/Web/API/NavigatorUAData/getHighEntropyValues), [WebGL shader precision](https://developer.mozilla.org/en-US/docs/Web/API/WebGLShaderPrecisionFormat), [DNT limitations](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/doNotTrack).
