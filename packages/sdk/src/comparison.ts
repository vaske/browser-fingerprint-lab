import type { FingerprintResult, SignalResult } from "./types.js";
import { canonicalize } from "./normalization.js";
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
    value = JSON.parse(canonicalize(value));
    if (!value || typeof value !== "object" || Array.isArray(value))
      return false;
    const r = value as FingerprintResult;
    return (
      r.schemaVersion === "1" &&
      typeof r.sdkVersion === "string" &&
      r.sdkVersion.length > 0 &&
      typeof r.collectedAt === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(
        r.collectedAt,
      ) &&
      new Date(r.collectedAt).toISOString() ===
        r.collectedAt.replace(/(?<=:\d{2})Z$/, ".000Z") &&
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

export interface ComparisonWarning {
  code: "schema-mismatch" | "sdk-mismatch" | "collector-mismatch";
  message: string;
}
export interface ComparisonReport {
  compatible: boolean;
  warnings: ComparisonWarning[];
  signals: Comparison[];
  unchanged: number;
  changed: number;
  missing: number;
  /** Fraction unchanged across the union of signal names; null for two empty results. */
  similarity: number | null;
}
/** Equality remains observable across versions, but interpretation requires matching configurations. */
export function compareDetailed(
  a: FingerprintResult,
  b: FingerprintResult,
): ComparisonReport {
  const warnings: ComparisonWarning[] = [];
  if (a.schemaVersion !== b.schemaVersion)
    warnings.push({
      code: "schema-mismatch",
      message: "Observations use different schema versions.",
    });
  if (a.sdkVersion !== b.sdkVersion)
    warnings.push({
      code: "sdk-mismatch",
      message:
        "Observations use different SDK versions; collector recipes may differ.",
    });
  const names = (r: FingerprintResult) =>
    canonicalize(r.signals.map((s) => s.name).sort());
  if (names(a) !== names(b))
    warnings.push({
      code: "collector-mismatch",
      message: "Observations use different collector sets.",
    });
  const signals = compare(a, b),
    unchanged = signals.filter((s) => s.state === "unchanged").length,
    changed = signals.filter((s) => s.state === "changed").length,
    missing = signals.filter((s) => s.state === "missing").length;
  return {
    compatible: warnings.length === 0,
    warnings,
    signals,
    unchanged,
    changed,
    missing,
    similarity: signals.length ? unchanged / signals.length : null,
  };
}
