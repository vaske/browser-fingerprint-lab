import type { CollectorName } from "./types.js";
export interface CollectorMetadata {
  category: string;
  /** Source context, not an independence/entropy estimate. */
  scope: "browser" | "origin" | "page";
  role: "configuration" | "context" | "performance";
  cost: "low" | "rendering" | "timing";
}
const definitions: Record<CollectorName, CollectorMetadata> = {
  browser: {
    category: "Browser",
    scope: "browser",
    role: "configuration",
    cost: "low",
  },
  display: {
    category: "Display",
    scope: "browser",
    role: "configuration",
    cost: "low",
  },
  hardware: {
    category: "Hardware",
    scope: "browser",
    role: "configuration",
    cost: "low",
  },
  environment: {
    category: "Environment",
    scope: "browser",
    role: "configuration",
    cost: "low",
  },
  canvas: {
    category: "Graphics",
    scope: "browser",
    role: "configuration",
    cost: "rendering",
  },
  webgl: {
    category: "Graphics",
    scope: "browser",
    role: "configuration",
    cost: "rendering",
  },
  capabilities: {
    category: "Capabilities",
    scope: "browser",
    role: "configuration",
    cost: "low",
  },
  automation: {
    category: "Automation",
    scope: "browser",
    role: "context",
    cost: "low",
  },
  audio: {
    category: "Audio",
    scope: "browser",
    role: "configuration",
    cost: "rendering",
  },
  fonts: {
    category: "Typography",
    scope: "page",
    role: "configuration",
    cost: "rendering",
  },
  runtime: {
    category: "Runtime",
    scope: "page",
    role: "performance",
    cost: "timing",
  },
  privacy: {
    category: "Privacy",
    scope: "browser",
    role: "context",
    cost: "low",
  },
  preferences: {
    category: "Preferences",
    scope: "browser",
    role: "context",
    cost: "low",
  },
  input: {
    category: "Input",
    scope: "browser",
    role: "configuration",
    cost: "low",
  },
  locale: {
    category: "Locale",
    scope: "browser",
    role: "configuration",
    cost: "low",
  },
  media: {
    category: "Media",
    scope: "browser",
    role: "configuration",
    cost: "low",
  },
  webgl2: {
    category: "Graphics",
    scope: "browser",
    role: "configuration",
    cost: "rendering",
  },
  storage: {
    category: "Storage",
    scope: "origin",
    role: "context",
    cost: "low",
  },
  clientHints: {
    category: "Browser",
    scope: "origin",
    role: "configuration",
    cost: "low",
  },
  css: {
    category: "Capabilities",
    scope: "browser",
    role: "configuration",
    cost: "low",
  },
  math: {
    category: "Runtime features",
    scope: "browser",
    role: "configuration",
    cost: "low",
  },
  network: {
    category: "Network",
    scope: "browser",
    role: "context",
    cost: "low",
  },
  viewport: {
    category: "Display context",
    scope: "page",
    role: "context",
    cost: "low",
  },
  plugins: {
    category: "Browser",
    scope: "browser",
    role: "configuration",
    cost: "low",
  },
};
export const collectorMetadata: Readonly<
  Record<CollectorName, Readonly<CollectorMetadata>>
> = Object.freeze(
  Object.fromEntries(
    Object.entries(definitions).map(([name, metadata]) => [
      name,
      Object.freeze(metadata),
    ]),
  ) as Record<CollectorName, Readonly<CollectorMetadata>>,
);
