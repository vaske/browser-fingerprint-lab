import { SDK_VERSION } from "./version.js";
import { canonicalize } from "./normalization.js";
import { standardCollectors } from "./collectors/standard.js";
import { contextCollectors } from "./collectors/context.js";
import { platformCollectors } from "./collectors/platform.js";
import { graphicsCollectors } from "./collectors/graphics.js";
import { extendedCollectors } from "./collectors/extended.js";
import {
  presets,
  UnsupportedSignalError,
  CollectionAbortedError,
  type CollectorName,
  type FingerprintLabOptions,
  type FingerprintResult,
  type SignalCollector,
  type SignalResult,
  type CollectOptions,
  type CollectorContext,
} from "./types.js";
const builtins: Record<CollectorName, SignalCollector> = {
  ...standardCollectors,
  ...extendedCollectors,
  ...contextCollectors,
  ...platformCollectors,
  ...graphicsCollectors,
};
function isUnsupported(error: unknown): boolean {
  try {
    return error instanceof UnsupportedSignalError;
  } catch {
    return false;
  }
}
function errorMessage(error: unknown): string {
  try {
    return error instanceof Error ? String(error.message) : String(error);
  } catch {
    return "Collector failed with an unreadable error";
  }
}
/** Importing and constructing a lab never collects, stores or transmits signals. */
export class FingerprintLab {
  private readonly collectors: SignalCollector[];
  private readonly timeoutMs: number;
  constructor(options: FingerprintLabOptions = {}) {
    if (!options || typeof options !== "object")
      throw new TypeError("Expected collection options");
    this.timeoutMs = options.timeoutMs ?? 2000;
    if (
      !Number.isFinite(this.timeoutMs) ||
      this.timeoutMs <= 0 ||
      this.timeoutMs > 2147483647
    )
      throw new RangeError(
        "timeoutMs must be finite and between 0 (exclusive) and 2147483647",
      );
    const preset = options.preset ?? "standard";
    if (!Object.hasOwn(presets, preset))
      throw new TypeError("Unknown collection preset");
    const configured = options.collectors ?? presets[preset];
    if (!Array.isArray(configured))
      throw new TypeError("collectors must be an array");
    this.collectors = configured.map((c) => {
      const builtin = typeof c === "string";
      const collector = builtin
        ? Object.hasOwn(builtins, c)
          ? builtins[c as CollectorName]
          : undefined
        : (c as SignalCollector);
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
      const collect = collector.collect.bind(collector);
      return {
        name: collector.name,
        category: collector.category,
        collect: async (context: CollectorContext) => {
          // Node's partial navigator must not masquerade as a browser observation.
          if (
            builtin &&
            (typeof window === "undefined" || typeof document === "undefined")
          )
            throw new UnsupportedSignalError(
              "Browser collectors require a window and document",
            );
          return collect(context);
        },
      };
    });
    if (
      new Set(this.collectors.map((c) => c.name)).size !==
      this.collectors.length
    )
      throw new TypeError("Collector names must be unique");
  }
  async collect(options: CollectOptions = {}): Promise<FingerprintResult> {
    const signal = options.signal;
    if (signal?.aborted) throw new CollectionAbortedError();
    const start = performance.now(),
      collectedAt = new Date().toISOString();
    const signals: SignalResult[] = [];
    for (const collector of this.collectors) {
      if (signal?.aborted) throw new CollectionAbortedError();
      const started = performance.now(),
        controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      let onAbort: (() => void) | undefined;
      try {
        const interruption = new Promise<never>((_, reject) => {
          onAbort = () => {
            const error = new CollectionAbortedError();
            reject(error);
            controller.abort(error);
          };
          signal?.addEventListener("abort", onAbort, { once: true });
          timer = setTimeout(() => {
            const error = new Error(
              `Collector timed out after ${this.timeoutMs} ms`,
            );
            error.name = "TimeoutError";
            reject(error);
            controller.abort(error);
          }, this.timeoutMs);
          if (signal?.aborted) onAbort();
        });
        const value = await Promise.race([
          interruption,
          Promise.resolve().then(() => {
            if (controller.signal.aborted) throw controller.signal.reason;
            return collector.collect({ signal: controller.signal });
          }),
        ]);
        if (signal?.aborted) throw new CollectionAbortedError();
        const snapshot: unknown = JSON.parse(canonicalize(value));
        signals.push({
          name: collector.name,
          category: collector.category,
          value: snapshot,
          status: "success",
          durationMs: performance.now() - started,
        });
      } catch (error) {
        if (signal?.aborted) throw new CollectionAbortedError();
        signals.push({
          name: collector.name,
          category: collector.category,
          value: null,
          status: isUnsupported(error) ? "unsupported" : "error",
          error: errorMessage(error),
          durationMs: performance.now() - started,
        });
      } finally {
        if (timer !== undefined) clearTimeout(timer);
        if (onAbort) signal?.removeEventListener("abort", onAbort);
      }
    }
    if (signal?.aborted) throw new CollectionAbortedError();
    return {
      schemaVersion: "1",
      sdkVersion: SDK_VERSION,
      signals,
      durationMs: performance.now() - start,
      collectedAt,
    };
  }
}
