import { UnsupportedSignalError, type SignalCollector } from "../types.js";
import { observe } from "./context.js";
const hintKeys = [
  "architecture",
  "bitness",
  "model",
  "platformVersion",
  "fullVersionList",
  "wow64",
  "formFactors",
] as const;
interface UAData {
  brands?: { brand: string; version: string }[];
  mobile?: boolean;
  platform?: string;
  getHighEntropyValues?: (keys: string[]) => Promise<Record<string, unknown>>;
}
export const platformCollectors: Record<
  "locale" | "media" | "clientHints" | "css" | "math",
  SignalCollector
> = {
  locale: {
    name: "locale",
    category: "Locale",
    collect() {
      const date = new Date(Date.UTC(2020, 0, 2, 15, 4, 5));
      // Fixed instant, explicit UTC: do not let current date/DST drift contaminate formatting evidence.
      const dateFormat = new Intl.DateTimeFormat(undefined, {
        dateStyle: "full",
        timeStyle: "long",
        timeZone: "UTC",
      });
      const numberFormat = new Intl.NumberFormat(undefined, {
        useGrouping: true,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return {
        dateTimeOptions: dateFormat.resolvedOptions(),
        numberOptions: numberFormat.resolvedOptions(),
        dateSample: dateFormat.format(date),
        numberSample: numberFormat.format(1234567.89),
        negativeSample: numberFormat.format(-1234.5),
        collation: observe(() => new Intl.Collator().resolvedOptions()),
        pluralRules: observe(() => new Intl.PluralRules().resolvedOptions()),
        relativeTime: observe(() =>
          typeof Intl.RelativeTimeFormat === "undefined"
            ? undefined
            : new Intl.RelativeTimeFormat(undefined, {
                numeric: "auto",
              }).format(-1, "day"),
        ),
      };
    },
  },
  media: {
    name: "media",
    category: "Media",
    collect() {
      const audio = document.createElement("audio"),
        video = document.createElement("video");
      if (
        typeof audio.canPlayType !== "function" ||
        typeof video.canPlayType !== "function"
      )
        throw new UnsupportedSignalError(
          "Codec capability queries are unavailable",
        );
      const audioTypes = [
        "audio/mpeg",
        'audio/mp4; codecs="mp4a.40.2"',
        'audio/ogg; codecs="vorbis"',
        'audio/ogg; codecs="opus"',
        'audio/webm; codecs="opus"',
        'audio/wav; codecs="1"',
        "audio/flac",
      ];
      const videoTypes = [
        'video/mp4; codecs="avc1.42E01E"',
        'video/mp4; codecs="hvc1.1.6.L93.B0"',
        'video/mp4; codecs="av01.0.05M.08"',
        'video/webm; codecs="vp8"',
        'video/webm; codecs="vp09.00.10.08"',
        'video/webm; codecs="av01.0.05M.08"',
        'video/ogg; codecs="theora"',
      ];
      // No src, playback, device enumeration, DRM session or permission request.
      return {
        audio: Object.fromEntries(
          audioTypes.map((type) => [type, audio.canPlayType(type)]),
        ),
        video: Object.fromEntries(
          videoTypes.map((type) => [type, video.canPlayType(type)]),
        ),
        mediaSource: observe(() =>
          typeof MediaSource === "undefined"
            ? undefined
            : Object.fromEntries(
                [...audioTypes, ...videoTypes].map((type) => [
                  type,
                  MediaSource.isTypeSupported(type),
                ]),
              ),
        ),
        recorder: observe(() =>
          typeof MediaRecorder === "undefined"
            ? undefined
            : Object.fromEntries(
                [...audioTypes, ...videoTypes].map((type) => [
                  type,
                  MediaRecorder.isTypeSupported(type),
                ]),
              ),
        ),
      };
    },
  },
  clientHints: {
    name: "clientHints",
    category: "Browser",
    async collect({ signal }) {
      const data = (navigator as Navigator & { userAgentData?: UAData })
        .userAgentData;
      if (!data)
        throw new UnsupportedSignalError(
          "User-Agent Client Hints are unavailable",
        );
      const low = {
        brands:
          data.brands?.map((b) => ({ brand: b.brand, version: b.version })) ??
          null,
        mobile: data.mobile ?? null,
        platform: data.platform ?? null,
      };
      if (!data.getHighEntropyValues)
        return {
          ...low,
          highEntropy: {
            status: "unsupported",
            values: null,
            requested: [...hintKeys],
            returned: [],
          },
        };
      try {
        const result = await data.getHighEntropyValues([...hintKeys]);
        if (signal.aborted) throw signal.reason;
        const values: Record<string, unknown> = {};
        const returned: string[] = [];
        for (const key of hintKeys) {
          values[key] = result[key] ?? null;
          if (result[key] !== undefined) returned.push(key);
        }
        return {
          ...low,
          highEntropy: {
            status: returned.length ? "available" : "restricted",
            requested: [...hintKeys],
            returned,
            values,
          },
        };
      } catch (error) {
        if (signal.aborted) throw signal.reason;
        if (
          error instanceof Error &&
          ["NotAllowedError", "SecurityError"].includes(error.name)
        )
          return {
            ...low,
            highEntropy: {
              status: "blocked",
              values: null,
              requested: [...hintKeys],
              returned: [],
            },
          };
        throw error;
      }
    },
  },
  css: {
    name: "css",
    category: "Capabilities",
    collect() {
      if (typeof CSS === "undefined" || typeof CSS.supports !== "function")
        throw new UnsupportedSignalError("CSS feature queries are unavailable");
      const queries = [
        "display: grid",
        "display: flex",
        "display: subgrid",
        "grid-template-columns: subgrid",
        "container-type: inline-size",
        "content-visibility: auto",
        "color: color(display-p3 1 0 0)",
        "color: oklch(50% 0.2 30)",
        "color: color-mix(in srgb, red, blue)",
        "backdrop-filter: blur(1px)",
        "text-wrap: balance",
        "text-wrap: pretty",
        'font-variation-settings: "wght" 500',
        "font-optical-sizing: auto",
        "scrollbar-gutter: stable",
        "scroll-timeline-name: --lab",
        "animation-timeline: scroll()",
        "anchor-name: --lab",
        "position-anchor: --lab",
        "view-transition-name: lab",
        "height: 100dvh",
        "aspect-ratio: 1",
        "overscroll-behavior: contain",
        "touch-action: manipulation",
      ];
      return {
        features: Object.fromEntries(
          queries.map((query) => [query, CSS.supports(query)]),
        ),
        selectors: observe(() => ({
          has: CSS.supports("selector(:has(*))"),
          focusVisible: CSS.supports("selector(:focus-visible)"),
          where: CSS.supports("selector(:where(*))"),
        })),
        displayGamut: {
          srgb:
            typeof matchMedia === "function"
              ? matchMedia("(color-gamut: srgb)").matches
              : null,
          p3:
            typeof matchMedia === "function"
              ? matchMedia("(color-gamut: p3)").matches
              : null,
          rec2020:
            typeof matchMedia === "function"
              ? matchMedia("(color-gamut: rec2020)").matches
              : null,
        },
      };
    },
  },
  math: {
    name: "math",
    category: "Runtime features",
    collect() {
      // Fixed finite inputs: deterministic implementation characteristics, not execution speed.
      return {
        method: "math-functions-v1",
        acos: Math.acos(0.12312423423423424),
        acosh: Math.acosh(1e308),
        asin: Math.asin(0.12312423423423424),
        asinh: Math.asinh(1),
        atan: Math.atan(0.5),
        atanh: Math.atanh(0.5),
        atan2: Math.atan2(1, 3),
        cbrt: Math.cbrt(100),
        cos: Math.cos(1e20),
        cosh: Math.cosh(1),
        expm1: Math.expm1(1),
        exp: Math.exp(1),
        hypot: Math.hypot(1, 2, 3),
        log: Math.log(2),
        log1p: Math.log1p(10),
        log2: Math.log2(10),
        log10: Math.log10(2),
        pow: Math.pow(Math.PI, -100),
        sin: Math.sin(1e20),
        sinh: Math.sinh(1),
        sqrt: Math.sqrt(2),
        tan: Math.tan(-1e20),
        tanh: Math.tanh(1),
        fround: Math.fround(Math.PI),
      };
    },
  },
};
