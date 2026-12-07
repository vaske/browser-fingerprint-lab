# Signal reference

| Collector        | Values                                                         | Limitations                                                                                   |
| ---------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| browser          | User agent, languages, platform, cookies enabled               | User agent may be reduced or overridden; cookieEnabled is capability, not tracking permission |
| display          | Screen and available dimensions, depth, pixel ratio            | Can change with monitors, scaling and privacy controls                                        |
| hardware         | Logical cores, memory, touch points                            | Memory is optional and coarse; null does not imply automation                                 |
| environment      | Intl locale and time zone                                      | Can be manually changed or normalized                                                         |
| canvas           | SHA-256 of a fixed 320×80 generic-font drawing (`text-arc-v2`) | Rendering varies with fonts, graphics and privacy noise; not a device ID                      |
| webgl            | Vendor, renderer, version, texture limit                       | May be masked or unavailable; debug extension is optional                                     |
| capabilities     | WebAssembly, WebRTC, workers, WebGPU, canvas, PDF              | Presence alone does not establish functional support or uniqueness                            |
| audio (opt-in)   | Fixed offline triangle/compressor render hash                  | No playback/microphone; privacy controls may block or normalize                               |
| fonts (opt-in)   | Ten candidate-family widths against generic baselines          | Not an installed-font inventory; page-defined font families skipped                           |
| runtime (opt-in) | Seven bounded loop samples                                     | Performance only; JIT/scheduling/timer resolution make it unstable                            |
| automation       | navigator.webdriver                                            | Controlled indicator only; neither presence nor absence establishes bot identity              |

Errors and unsupported APIs are distinct statuses. Every collector is independently configurable and timed with performance.now. Timings are excluded from fingerprint comparison. The total duration includes orchestration overhead.

## Comprehensive-only additions

The default/extended collectors above are preserved. [SDK coverage](sdk-coverage.md) describes the 13 new collectors, exact data boundaries, presets and evaluation plan. See the [SDK README](../packages/sdk/README.md#comprehensive-fingerprint-observations) for the full table and use without the dashboard. `storage` measures availability only; it does not persist observations. `network` exposes browser-provided metadata without requests or IP lookups. `clientHints` respects browser Permissions Policy.
