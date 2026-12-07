export type SignalStatus = "success" | "unsupported" | "error";
export interface SignalResult<T = unknown> {
  name: string;
  category: string;
  value: T | null;
  durationMs: number;
  status: SignalStatus;
  error?: string;
}
export interface SignalCollector {
  name: string;
  category: string;
  collect(): unknown | Promise<unknown>;
}
export interface FingerprintResult {
  schemaVersion: "1";
  sdkVersion: string;
  signals: SignalResult[];
  durationMs: number;
  collectedAt: string;
}
export const SDK_VERSION = "0.1.1";
export const collectorNames = [
  "browser",
  "display",
  "hardware",
  "environment",
  "canvas",
  "webgl",
  "capabilities",
  "automation",
] as const;
export type CollectorName = (typeof collectorNames)[number];
/** Throw from custom collectors when an API is unavailable, rather than broken. */
export class UnsupportedSignalError extends Error {
  override name = "UnsupportedSignalError";
}
export interface FingerprintLabOptions {
  collectors?: readonly (CollectorName | SignalCollector)[];
  /** Per-collector async deadline in milliseconds. Does not interrupt synchronous work. Default: 2000. */
  timeoutMs?: number;
}
function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
/** Validate the portable JSON subset without executing getters or toJSON methods. */
function assertJson(value: unknown, ancestors = new Set<object>()): void {
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (typeof value !== "object")
    throw new TypeError("Signal values must contain only finite JSON data");
  if (ancestors.has(value))
    throw new TypeError("Signal values must not contain cycles");
  if (
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) !== Object.prototype &&
    Object.getPrototypeOf(value) !== null
  )
    throw new TypeError("Signal objects must be plain JSON objects");
  ancestors.add(value);
  try {
    if (Object.getOwnPropertySymbols(value).length)
      throw new TypeError("Symbol keys are not JSON data");
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
        if (!descriptor || !("value" in descriptor))
          throw new TypeError("Sparse arrays and getters are not JSON data");
        assertJson(descriptor.value, ancestors);
      }
    } else {
      for (const descriptor of Object.values(
        Object.getOwnPropertyDescriptors(value),
      )) {
        if (!descriptor.enumerable) continue;
        if (!("value" in descriptor))
          throw new TypeError("Getters are not JSON data");
        assertJson(descriptor.value, ancestors);
      }
    }
  } finally {
    ancestors.delete(value);
  }
}
function encodeCanonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value))
    return "[" + value.map(encodeCanonical).join(",") + "]";
  return (
    "{" +
    Object.entries(value)
      .sort(([a], [b]) => compareStrings(a, b))
      .map(([key, v]) => JSON.stringify(key) + ":" + encodeCanonical(v))
      .join(",") +
    "}"
  );
}
/** Stable JSON using locale-independent UTF-16 key ordering. Rejects lossy values. */
export function canonicalize(value: unknown): string {
  assertJson(value);
  return encodeCanonical(value);
}
export function signature(result: FingerprintResult): string {
  return canonicalize(
    [...result.signals]
      .sort((a, b) => compareStrings(a.name, b.name))
      .map((s) => ({ name: s.name, status: s.status, value: s.value })),
  );
}
export async function digest(value: unknown): Promise<string> {
  if (!globalThis.crypto?.subtle)
    throw new UnsupportedSignalError(
      "SHA-256 requires Web Crypto in a secure context",
    );
  const bytes = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canonicalize(value)),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
const builtins: Record<CollectorName, SignalCollector> = {
  browser: {
    name: "browser",
    category: "Browser",
    collect: () => ({
      userAgent: navigator.userAgent,
      languages: [...navigator.languages],
      platform: navigator.platform,
      cookieEnabled: navigator.cookieEnabled,
    }),
  },
  display: {
    name: "display",
    category: "Display",
    collect: () => ({
      width: screen.width,
      height: screen.height,
      availableWidth: screen.availWidth,
      availableHeight: screen.availHeight,
      colorDepth: screen.colorDepth,
      pixelRatio: devicePixelRatio,
    }),
  },
  hardware: {
    name: "hardware",
    category: "Hardware",
    collect: () => ({
      logicalCores: navigator.hardwareConcurrency ?? null,
      deviceMemoryGB:
        (navigator as Navigator & { deviceMemory?: number }).deviceMemory ??
        null,
      maxTouchPoints: navigator.maxTouchPoints ?? null,
    }),
  },
  environment: {
    name: "environment",
    category: "Environment",
    collect: () => ({
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: Intl.DateTimeFormat().resolvedOptions().locale,
    }),
  },
  canvas: {
    name: "canvas",
    category: "Graphics",
    collect: async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 80;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new UnsupportedSignalError("Canvas 2D is unavailable");
      ctx.fillStyle = "#eee7d6";
      ctx.fillRect(0, 0, 320, 80);
      ctx.fillStyle = "#245f50";
      ctx.font = "19px Arial";
      ctx.fillText("Fingerprint Lab ∑ Ω 012345", 12, 35);
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "#e7b658";
      ctx.beginPath();
      ctx.arc(230, 40, 25, 0, Math.PI * 2);
      ctx.fill();
      return {
        sha256: await digest(canvas.toDataURL()),
        width: 320,
        height: 80,
      };
    },
  },
  webgl: {
    name: "webgl",
    category: "Graphics",
    collect: () => {
      const gl = document.createElement("canvas").getContext("webgl");
      if (!gl) throw new UnsupportedSignalError("WebGL is unavailable");
      try {
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          vendor: gl.getParameter(gl.VENDOR),
          renderer: gl.getParameter(gl.RENDERER),
          version: gl.getParameter(gl.VERSION),
          unmaskedVendor: ext
            ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)
            : null,
          unmaskedRenderer: ext
            ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
            : null,
          maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        };
      } finally {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    },
  },
  capabilities: {
    name: "capabilities",
    category: "Capabilities",
    collect: () => ({
      webAssembly: typeof WebAssembly !== "undefined",
      webRTC: typeof RTCPeerConnection !== "undefined",
      serviceWorker: "serviceWorker" in navigator,
      webGPU: "gpu" in navigator,
      offscreenCanvas: typeof OffscreenCanvas !== "undefined",
      pdfViewer: navigator.pdfViewerEnabled ?? null,
    }),
  },
  automation: {
    name: "automation",
    category: "Automation",
    collect: () => ({
      webdriver: navigator.webdriver ?? null,
      note: "An exposed automation indicator is an observation, not a bot classification.",
    }),
  },
};
export class FingerprintLab {
  private collectors: SignalCollector[];
  private timeoutMs: number;
  constructor(options: FingerprintLabOptions = {}) {
    this.timeoutMs = options.timeoutMs ?? 2000;
    if (
      !Number.isFinite(this.timeoutMs) ||
      this.timeoutMs <= 0 ||
      this.timeoutMs > 2147483647
    )
      throw new RangeError(
        "timeoutMs must be finite and between 0 (exclusive) and 2147483647",
      );
    this.collectors = (options.collectors ?? collectorNames).map((c) => {
      const collector =
        typeof c === "string"
          ? Object.hasOwn(builtins, c)
            ? builtins[c]
            : undefined
          : c;
      if (
        !collector ||
        typeof collector.name !== "string" ||
        !collector.name.trim() ||
        typeof collector.category !== "string" ||
        !collector.category.trim() ||
        typeof collector.collect !== "function"
      )
        throw new TypeError(
          "Each collector needs a unique nonempty name, category and collect function",
        );
      // Snapshot configuration while preserving method receivers on custom collectors.
      return {
        name: collector.name,
        category: collector.category,
        collect: collector.collect.bind(collector),
      };
    });
    if (
      new Set(this.collectors.map((c) => c.name)).size !==
      this.collectors.length
    )
      throw new Error("Collector names must be unique");
  }
  async collect(): Promise<FingerprintResult> {
    const start = performance.now();
    const collectedAt = new Date().toISOString();
    const signals: SignalResult[] = [];
    for (const c of this.collectors) {
      const started = performance.now();
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const value = await Promise.race([
          Promise.resolve().then(() => c.collect()),
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () =>
                reject(
                  new Error(`Collector timed out after ${this.timeoutMs} ms`),
                ),
              this.timeoutMs,
            );
          }),
        ]);
        assertJson(value);
        // Detach observations from mutable objects retained by custom collectors.
        const snapshot: unknown = JSON.parse(encodeCanonical(value));
        signals.push({
          name: c.name,
          category: c.category,
          value: snapshot,
          status: "success",
          durationMs: performance.now() - started,
        });
      } catch (error) {
        signals.push({
          name: c.name,
          category: c.category,
          value: null,
          status:
            error instanceof UnsupportedSignalError ? "unsupported" : "error",
          error: error instanceof Error ? error.message : String(error),
          durationMs: performance.now() - started,
        });
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }
    }
    return {
      schemaVersion: "1",
      sdkVersion: SDK_VERSION,
      signals,
      durationMs: performance.now() - start,
      collectedAt,
    };
  }
}
export interface Comparison {
  name: string;
  state: "unchanged" | "changed" | "missing";
  before: SignalResult | undefined;
  after: SignalResult | undefined;
}
export function compare(
  a: FingerprintResult,
  b: FingerprintResult,
): Comparison[] {
  return [...new Set([...a.signals, ...b.signals].map((s) => s.name))]
    .sort()
    .map((name) => {
      const before = a.signals.find((s) => s.name === name),
        after = b.signals.find((s) => s.name === name);
      return {
        name,
        before,
        after,
        state:
          !before || !after
            ? "missing"
            : canonicalize([before.status, before.value]) ===
                canonicalize([after.status, after.value])
              ? "unchanged"
              : "changed",
      };
    });
}
/** Safe schema guard for imported JSON. Does not throw on malformed inputs. */
export function isFingerprint(value: unknown): value is FingerprintResult {
  try {
    assertJson(value);
    if (!value || typeof value !== "object" || Array.isArray(value))
      return false;
    const r = value as FingerprintResult;
    return (
      r.schemaVersion === "1" &&
      typeof r.sdkVersion === "string" &&
      r.sdkVersion.length > 0 &&
      typeof r.collectedAt === "string" &&
      !Number.isNaN(Date.parse(r.collectedAt)) &&
      Number.isFinite(r.durationMs) &&
      r.durationMs >= 0 &&
      Array.isArray(r.signals) &&
      new Set(r.signals.map((s) => s?.name)).size === r.signals.length &&
      r.signals.every(
        (s) =>
          s &&
          typeof s === "object" &&
          !Array.isArray(s) &&
          typeof s.name === "string" &&
          s.name.trim().length > 0 &&
          typeof s.category === "string" &&
          s.category.trim().length > 0 &&
          ["success", "unsupported", "error"].includes(s.status) &&
          Number.isFinite(s.durationMs) &&
          s.durationMs >= 0 &&
          "value" in s &&
          (s.status === "success" || s.value === null) &&
          (s.error === undefined || typeof s.error === "string"),
      )
    );
  } catch {
    return false;
  }
}
