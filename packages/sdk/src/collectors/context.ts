import { UnsupportedSignalError, type SignalCollector } from "../types.js";
type Observation =
  | { status: "available"; value: unknown }
  | { status: "unsupported" | "blocked" | "error"; value: null };
/** Optional fields stay distinguishable even when a browser throws on property access. */
export function observe(read: () => unknown): Observation {
  try {
    const value = read();
    return value === undefined
      ? { status: "unsupported", value: null }
      : { status: "available", value };
  } catch (error) {
    let blocked = false;
    try {
      blocked =
        error instanceof Error &&
        ["SecurityError", "NotAllowedError"].includes(error.name);
    } catch {
      /* Hostile property exception. */
    }
    return { status: blocked ? "blocked" : "error", value: null };
  }
}
function match(query: string): boolean | null {
  if (typeof matchMedia !== "function") return null;
  const result = matchMedia(query);
  return result.media === "not all" ? null : result.matches;
}
function preference(feature: string, values: readonly string[]): string | null {
  for (const value of values)
    if (match(`(${feature}: ${value})`) === true) return value;
  return null;
}
function storageAccess(name: "localStorage" | "sessionStorage"): Observation {
  return observe(() => {
    // Obtain a handle only: never read keys/values, iterate, write, or clear data.
    const value = window[name];
    return value === undefined ? undefined : true;
  });
}
export const contextCollectors: Record<
  | "privacy"
  | "preferences"
  | "input"
  | "storage"
  | "network"
  | "viewport"
  | "plugins",
  SignalCollector
> = {
  privacy: {
    name: "privacy",
    category: "Privacy",
    collect() {
      const nav = navigator as Navigator & {
        globalPrivacyControl?: boolean;
        doNotTrack?: string | null;
      };
      return {
        globalPrivacyControl: observe(() => nav.globalPrivacyControl),
        doNotTrack: observe(() => nav.doNotTrack),
      };
    },
  },
  preferences: {
    name: "preferences",
    category: "Preferences",
    collect() {
      if (typeof matchMedia !== "function")
        throw new UnsupportedSignalError("Media query matching is unavailable");
      return {
        colorScheme: preference("prefers-color-scheme", ["dark", "light"]),
        reducedMotion: preference("prefers-reduced-motion", [
          "reduce",
          "no-preference",
        ]),
        contrast: preference("prefers-contrast", [
          "more",
          "less",
          "custom",
          "no-preference",
        ]),
        forcedColors: preference("forced-colors", ["active", "none"]),
        reducedTransparency: preference("prefers-reduced-transparency", [
          "reduce",
          "no-preference",
        ]),
        reducedData: preference("prefers-reduced-data", [
          "reduce",
          "no-preference",
        ]),
        invertedColors: preference("inverted-colors", ["inverted", "none"]),
      };
    },
  },
  input: {
    name: "input",
    category: "Input",
    collect() {
      if (typeof matchMedia !== "function")
        throw new UnsupportedSignalError(
          "Input media query matching is unavailable",
        );
      return {
        maxTouchPoints: navigator.maxTouchPoints ?? null,
        touchEvents: "ontouchstart" in window,
        pointer: preference("pointer", ["fine", "coarse", "none"]),
        hover: preference("hover", ["hover", "none"]),
        anyPointer: {
          fine: match("(any-pointer: fine)"),
          coarse: match("(any-pointer: coarse)"),
          none: match("(any-pointer: none)"),
        },
        anyHover: match("(any-hover: hover)"),
      };
    },
  },
  storage: {
    name: "storage",
    category: "Storage",
    collect() {
      return {
        localStorage: storageAccess("localStorage"),
        sessionStorage: storageAccess("sessionStorage"),
        indexedDB: observe(() =>
          typeof window.indexedDB === "undefined" ? undefined : true,
        ),
        cacheStorage: observe(() =>
          typeof window.caches === "undefined" ? undefined : true,
        ),
        storageManager: observe(() =>
          typeof navigator.storage === "undefined" ? undefined : true,
        ),
        cookieEnabled: observe(() => navigator.cookieEnabled),
        method: "handle-availability-v1",
      };
    },
  },
  network: {
    name: "network",
    category: "Network",
    collect() {
      const connection = (
        navigator as Navigator & {
          connection?: {
            effectiveType?: string;
            downlink?: number;
            rtt?: number;
            saveData?: boolean;
            type?: string;
          };
        }
      ).connection;
      return {
        online: navigator.onLine ?? null,
        connectionAPI: connection !== undefined,
        effectiveType: connection?.effectiveType ?? null,
        downlinkMbps: connection?.downlink ?? null,
        rttMs: connection?.rtt ?? null,
        saveData: connection?.saveData ?? null,
        type: connection?.type ?? null,
      };
    },
  },
  viewport: {
    name: "viewport",
    category: "Display context",
    collect() {
      const visual = window.visualViewport;
      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        outerWidth: window.outerWidth,
        outerHeight: window.outerHeight,
        devicePixelRatio: window.devicePixelRatio,
        orientation: screen.orientation
          ? { type: screen.orientation.type, angle: screen.orientation.angle }
          : null,
        visual: visual
          ? { width: visual.width, height: visual.height, scale: visual.scale }
          : null,
      };
    },
  },
  plugins: {
    name: "plugins",
    category: "Browser",
    collect() {
      if (!navigator.plugins || !navigator.mimeTypes)
        throw new UnsupportedSignalError("Legacy plugin lists are unavailable");
      return {
        plugins: Array.from(navigator.plugins, (p) => ({
          name: p.name,
          description: p.description,
          filename: p.filename,
          mimeTypes: Array.from(p, (m) => m.type).sort(),
        })).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
        mimeTypes: Array.from(navigator.mimeTypes, (m) => ({
          type: m.type,
          suffixes: m.suffixes,
          description: m.description,
        })).sort((a, b) => (a.type < b.type ? -1 : a.type > b.type ? 1 : 0)),
      };
    },
  },
};
