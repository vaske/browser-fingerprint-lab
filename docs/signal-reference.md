# Signal reference

| Collector | Values | Limitations |
| --- | --- | --- |
| browser | User agent, languages, platform, cookies enabled | User agent may be reduced or overridden; cookieEnabled is capability, not tracking permission |
| display | Screen and available dimensions, depth, pixel ratio | Can change with monitors, scaling and privacy controls |
| hardware | Logical cores, memory, touch points | Memory is optional and coarse; null does not imply automation |
| environment | Intl locale and time zone | Can be manually changed or normalized |
| canvas | SHA-256 of a fixed 320×80 drawing | Rendering varies with fonts, graphics and privacy noise; not a device ID |
| webgl | Vendor, renderer, version, texture limit | May be masked or unavailable; debug extension is optional |
| capabilities | WebAssembly, WebRTC, workers, WebGPU, canvas, PDF | Presence alone does not establish functional support or uniqueness |
| automation | navigator.webdriver | Controlled indicator only; neither presence nor absence establishes bot identity |

Errors and unsupported APIs are distinct statuses. Every collector is independently configurable and timed with performance.now. Timings are excluded from fingerprint comparison. The total duration includes orchestration overhead.
