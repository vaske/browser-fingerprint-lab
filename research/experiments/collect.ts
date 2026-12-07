import { chromium, firefox, webkit } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import type { FingerprintResult } from "../../packages/sdk/src/index";
const args = process.argv.slice(2);
function arg(name: string, fallback: string) {
  return args[args.indexOf(name) + 1] && args.includes(name)
    ? args[args.indexOf(name) + 1]
    : fallback;
}
const browserName = arg("--browser", "chromium");
const engine = { chromium, firefox, webkit }[browserName];
if (!engine) throw new Error("Use --browser chromium|firefox|webkit");
const runs = Number(arg("--runs", "10"));
if (!Number.isInteger(runs) || runs < 2 || runs > 1000)
  throw new Error("Runs must be an integer from 2 to 1000");
const environment = arg("--environment", `${browserName}-local-headless`),
  url = arg("--url", "http://127.0.0.1:5173"),
  output = arg("--output", "research/datasets/observations.json");
const browser = await engine.launch();
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const observations = [];
  for (let i = 0; i < runs; i++) {
    await page.goto(url);
    const result = (await page.evaluate(async () => {
      // Vite serves the SDK as a browser ES module, independently of React.
      const moduleUrl = "/src/sdk.ts";
      const sdk = await import(/* @vite-ignore */ moduleUrl);
      return new sdk.FingerprintLab().collect();
    })) as FingerprintResult;
    observations.push({
      id: crypto.randomUUID(),
      label: `${browserName} reload ${i + 1}`,
      environment,
      result,
    });
  }
  const path = await import("node:path");
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(observations, null, 2) + "\n");
  await writeFile(
    output.replace(/\.json$/, "") + ".manifest.json",
    JSON.stringify(
      {
        schemaVersion: "1",
        experiment: "page-reload-stability",
        hypothesis:
          "Signals remain unchanged across page reloads in a single browser context.",
        browser: browserName,
        browserVersion: browser.version(),
        environment,
        runs,
        headless: true,
        groundTruth: "automated",
        node: process.version,
        platform: process.platform,
        createdAt: new Date().toISOString(),
        conditions:
          "Fresh page navigation; same context and viewport; no browser restart.",
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`Wrote ${runs} observations to ${output}`);
} finally {
  await browser.close();
}
