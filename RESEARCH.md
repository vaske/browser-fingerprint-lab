# Research protocol

## Questions and preregistered hypotheses

RQ1 stability: browser, display, hardware and environment values remain constant over same-context reloads. Report unchanged rates; include negative findings.

RQ2 information: individual signal distributions vary in their empirical entropy. Estimate joint distributions directly; do not sum correlated marginal entropies.

RQ3 privacy: privacy configurations change availability or values. Treat unavailable APIs as observations, not detection failures.

RQ4 automation: controlled automated and manual observations may differ. Record ground truth explicitly. The current implementation reports an indicator and does not classify browsers.

RQ5 identity: collisions and changing values limit reliability. A hash match is not proof of a shared device or person.

RQ6 performance: collection latency varies by collector and environment. Report median, nearest-rank p95 and p99 with sample size. Small-sample tails are descriptive only.

## Protocol

Before collection, record the hypothesis, browser/engine and version, OS/version, hardware, profile, privacy settings, viewport, headless status and changed conditions. Assign an environment label to a browser/profile/configuration, not a person. Hold configuration constant for baseline runs. Collect at least 20 reloads for exploration, then independently test tabs, browser restarts, computer restarts and multi-day sessions. Those conditions are not interchangeable.

Group repeated observations by environment. Compare chronologically adjacent observations with both signals present. The stability denominator is comparable pairs; report unavailable/error statuses separately where interpreting causes. The included analysis compares status plus value, so repeated errors are unchanged observations, not evidence of successful collector reliability.

Entropy is empirical Shannon entropy over status/value pairs. Pair collision rate is the fraction of unordered observation pairs with identical status/value. Both are conditional on this dataset and dependent repetitions. Stratify by collector configuration before comparing joint entropy. Do not treat repeated samples as independent devices or infer population uniqueness.

No controlled study has yet been published. The initial target of multiple browsers, operating systems and independent environments is a recruitment goal, not existing evidence. Publish configuration, analysis code, aggregate outputs, limitations and negative findings. Only release datasets with explicit informed consent and a disclosure assessment.

## v0.2 optional collectors

Record whether audio, fonts and runtime were enabled. Audio uses a fixed 4096-frame, mono 44.1 kHz offline graph (`triangle-compressor-v1`); no playback or microphone is used. Typography compares ten candidate families against three generic fallback widths; differences are observations, not validated installed-font ground truth. Skip page-defined font families, whether loaded or not. Runtime samples are deliberately variable and must not inflate an identity signature or be described as stable hardware evidence.

The generic-font canvas recipe is `text-arc-v2`; hashes from the original Arial recipe are not comparable. Compare observations only within the same SDK version and rendering method. Package compatibility tests cover bundled Chromium/Firefox/WebKit, not an independent-device study or actual browser private-mode coverage.

## v0.3 coverage protocol

The [coverage audit](docs/sdk-coverage.md) maps each new collector to the roadmap. Record the exact preset or names and use matching SDK versions. Test per-field availability before interpreting entropy: absent GPC, unsupported WebGL 2 and policy-restricted client hints are not bot evidence. DNT is deprecated and neither false nor absence is consent. Origin storage and client-hint policy must be controlled across comparisons.

Locale samples use 2020-01-02T15:04:05Z with UTC. Network, viewport and runtime values are contextual/variable and should be analyzed separately from configuration signatures. Exposed plugins may be static compatibility surfaces. Math/CSS/codec/graphics observations are correlated with engine and OS; do not add marginal entropies. Preserve available/blocked/unsupported/error distinctions for optional fields. Source/role/cost metadata is descriptive, not empirical evidence of stability.
