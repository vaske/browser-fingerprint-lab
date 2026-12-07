export { SDK_VERSION } from "./version.js";
export * from "./types.js";
export { FingerprintLab } from "./core.js";
export {
  canonicalize,
  signature,
  digest,
  type SignatureOptions,
} from "./normalization.js";
export {
  compare,
  compareDetailed,
  isFingerprint,
  type Comparison,
  type ComparisonReport,
  type ComparisonWarning,
} from "./comparison.js";
export { collectorMetadata, type CollectorMetadata } from "./metadata.js";
