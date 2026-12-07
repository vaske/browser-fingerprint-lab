export type SignalStatus = "success" | "unsupported" | "error";
export interface SignalResult<T = unknown> {
  name: string;
  category: string;
  value: T | null;
  durationMs: number;
  status: SignalStatus;
  error?: string;
}
export interface CollectorContext {
  /** Aborted on timeout or when the caller cancels the collection. */
  signal: AbortSignal;
}
export interface CollectOptions {
  signal?: AbortSignal;
}
export interface SignalCollector {
  name: string;
  category: string;
  collect(context: CollectorContext): unknown | Promise<unknown>;
}
export interface FingerprintResult {
  schemaVersion: "1";
  sdkVersion: string;
  signals: SignalResult[];
  durationMs: number;
  collectedAt: string;
}

export type CollectionPreset =
  "minimal" | "standard" | "extended" | "comprehensive";
export interface FingerprintLabOptions {
  collectors?: readonly (CollectorName | SignalCollector)[];
  preset?: CollectionPreset;
  /** Async deadline per collector. Default 2000 ms; cannot preempt synchronous work. */
  timeoutMs?: number;
}
export const defaultCollectorNames = Object.freeze([
  "browser",
  "display",
  "hardware",
  "environment",
  "canvas",
  "webgl",
  "capabilities",
  "automation",
] as const);
export const extendedCollectorNames = Object.freeze([
  ...defaultCollectorNames,
  "audio",
  "fonts",
  "runtime",
] as const);
export const collectorNames = Object.freeze([
  ...extendedCollectorNames,
  "privacy",
  "preferences",
  "input",
  "locale",
  "media",
  "webgl2",
  "storage",
  "clientHints",
  "css",
  "math",
  "network",
  "viewport",
  "plugins",
] as const);
export type CollectorName = (typeof collectorNames)[number];
export const presets: Readonly<
  Record<CollectionPreset, readonly CollectorName[]>
> = Object.freeze({
  minimal: Object.freeze([
    "browser",
    "display",
    "hardware",
    "environment",
  ] as const),
  standard: defaultCollectorNames,
  extended: extendedCollectorNames,
  comprehensive: collectorNames,
});
export class UnsupportedSignalError extends Error {
  override name = "UnsupportedSignalError";
}
export class CollectionAbortedError extends Error {
  override name = "AbortError";
  constructor() {
    super("Fingerprint collection was cancelled");
  }
}
