import type { FingerprintResult } from "./types.js";
import { UnsupportedSignalError } from "./types.js";
export function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
/** Stable JSON: finite values only, UTF-16 object-key ordering, no user getters. */
export function canonicalize(value: unknown): string {
  const ancestors = new Set<object>();
  let count = 0;
  function encode(v: unknown, depth: number): string {
    if (++count > 100_000 || depth > 100)
      throw new TypeError(
        "JSON value exceeds the maximum size or nesting depth",
      );
    if (v === null || typeof v === "string" || typeof v === "boolean")
      return JSON.stringify(v);
    if (typeof v === "number" && Number.isFinite(v)) return JSON.stringify(v);
    if (typeof v !== "object")
      throw new TypeError("Signal values must contain only finite JSON data");
    if (ancestors.has(v))
      throw new TypeError("Signal values must not contain cycles");
    const array = Array.isArray(v);
    if (
      !array &&
      Object.getPrototypeOf(v) !== Object.prototype &&
      Object.getPrototypeOf(v) !== null
    )
      throw new TypeError("Signal objects must be plain JSON objects");
    ancestors.add(v);
    try {
      if (Object.getOwnPropertySymbols(v).length)
        throw new TypeError("Symbol keys are not JSON data");
      const descriptors = Object.getOwnPropertyDescriptors(v);
      if (array) {
        const length = descriptors.length.value as number;
        if (length > 100_000)
          throw new TypeError("JSON array exceeds the maximum size");
        for (const key of Object.keys(descriptors)) {
          if (key === "length") continue;
          const index = Number(key);
          if (
            !Number.isInteger(index) ||
            index < 0 ||
            index >= length ||
            String(index) !== key
          )
            throw new TypeError("Named array properties are not JSON data");
        }
        const values: string[] = [];
        for (let i = 0; i < length; i++) {
          const descriptor = descriptors[String(i)];
          if (!descriptor || !("value" in descriptor))
            throw new TypeError("Sparse arrays and getters are not JSON data");
          values.push(encode(descriptor.value, depth + 1));
        }
        return "[" + values.join(",") + "]";
      }
      const values: string[] = [];
      for (const key of Object.keys(descriptors).sort(compareStrings)) {
        const descriptor = descriptors[key];
        if (!descriptor.enumerable) continue;
        if (!("value" in descriptor))
          throw new TypeError("Getters are not JSON data");
        values.push(
          JSON.stringify(key) + ":" + encode(descriptor.value, depth + 1),
        );
      }
      return "{" + values.join(",") + "}";
    } finally {
      ancestors.delete(v);
    }
  }
  return encode(value, 0);
}
export interface SignatureOptions {
  /** Select exact signal names, including custom collectors. Omit for all signals. */
  include?: readonly string[];
  /** Exclude variable/contextual signals from a comparison signature. */
  exclude?: readonly string[];
}
export function signature(
  result: FingerprintResult,
  options: SignatureOptions = {},
): string {
  return canonicalize(
    [...result.signals]
      .filter(
        (s) =>
          (!options.include || options.include.includes(s.name)) &&
          !options.exclude?.includes(s.name),
      )
      .sort((a, b) => compareStrings(a.name, b.name))
      .map((s) => ({ name: s.name, status: s.status, value: s.value })),
  );
}
/** SHA-256 of canonical JSON (including quotes when the input is a string). */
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
