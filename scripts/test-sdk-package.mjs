import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "@playwright/test";
const require = createRequire(import.meta.url);
const sdk = fileURLToPath(new URL("../packages/sdk/", import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), "fingerprint-sdk-package-"));
function run(command, args, cwd = temporary) {
  const r = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, npm_config_cache: join(temporary, "cache") },
  });
  if (r.status !== 0)
    throw new Error(`${command} ${args.join(" ")}\n${r.stdout}\n${r.stderr}`);
  return r.stdout;
}
try {
  run("npm", ["run", "build"], sdk);
  const [pack] = JSON.parse(
    run(
      "npm",
      ["pack", "--ignore-scripts", "--json", "--pack-destination", temporary],
      sdk,
    ),
  );
  assert.equal(pack.name, "@vaske/fingerprint-lab");
  assert.ok(
    pack.size <= 30 * 1024,
    `Package exceeds the 30 KiB compressed budget: ${pack.size}`,
  );
  console.log(`Packed size: ${pack.size} bytes; no runtime dependencies.`);
  for (const { path } of pack.files)
    assert.ok(
      path.startsWith("dist/") ||
        ["package.json", "README.md", "LICENSE"].includes(path),
      `Unexpected packed file: ${path}`,
    );
  for (const path of [
    "README.md",
    "LICENSE",
    "dist/index.js",
    "dist/index.d.ts",
    "dist/cjs/index.js",
    "dist/cjs/index.d.ts",
    "dist/cjs/package.json",
  ])
    assert.ok(
      pack.files.some((f) => f.path === path),
      `Missing ${path}`,
    );
  await writeFile(
    join(temporary, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  run("npm", [
    "install",
    join(temporary, pack.filename),
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    "--package-lock=false",
  ]);
  run(process.execPath, [
    "--input-type=module",
    "-e",
    `import {FingerprintLab,SDK_VERSION} from '@vaske/fingerprint-lab'; if(SDK_VERSION!=='${pack.version}') throw Error('Version mismatch'); const r=await new FingerprintLab().collect(); if(r.signals.some(s=>s.status!=="unsupported")) throw Error("SSR availability");`,
  ]);
  run(process.execPath, [
    "-e",
    `const {FingerprintLab,SDK_VERSION}=require('@vaske/fingerprint-lab'); if(typeof FingerprintLab!=='function'||SDK_VERSION!=='${pack.version}')throw Error('CJS exports');`,
  ]);
  const consumer = `import {FingerprintLab,type FingerprintResult,type SignalCollector,UnsupportedSignalError} from '@vaske/fingerprint-lab';\nconst custom:SignalCollector={name:'custom',category:'test',collect(){throw new UnsupportedSignalError('unavailable')}};\nconst result:Promise<FingerprintResult>=new FingerprintLab({collectors:[custom],preset:"comprehensive",timeoutMs:50}).collect({signal:new AbortController().signal});\nvoid result;`;
  for (const extension of ["mts", "cts"]) {
    const path = join(temporary, `consumer.${extension}`);
    await writeFile(path, consumer);
    run(process.execPath, [
      require.resolve("typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--target",
      "ES2022",
      "--module",
      "NodeNext",
      "--moduleResolution",
      "NodeNext",
      "--lib",
      "ES2022,DOM",
      path,
    ]);
  }
  const modules = new Map();
  for (const { path } of pack.files) {
    if (
      path.startsWith("dist/") &&
      !path.startsWith("dist/cjs/") &&
      path.endsWith(".js")
    )
      modules.set(
        "/sdk/" + path.slice("dist/".length),
        await readFile(
          join(temporary, "node_modules/@vaske/fingerprint-lab", path),
          "utf8",
        ),
      );
  }
  const engines = process.argv.includes("--all-browsers")
    ? { chromium, firefox, webkit }
    : { chromium };
  for (const [name, engine] of Object.entries(engines)) {
    const browser = await engine.launch();
    try {
      const context = await browser.newContext();
      const page = await context.newPage();
      const network = [];
      page.on("request", (r) => network.push(r.url()));
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== "https://sdk.test") return route.abort();
        if (url.pathname === "/")
          return route.fulfill({
            contentType: "text/html",
            body: "<!doctype html><title>SDK package test</title>",
          });
        const body = modules.get(url.pathname);
        return body === undefined
          ? route.abort()
          : route.fulfill({ contentType: "text/javascript", body });
      });
      await page.goto("https://sdk.test/");
      const summary = await page.evaluate(async () => {
        const sdk = await import("https://sdk.test/sdk/index.js");
        // Host styles must not cause collection to download a page-defined font.
        const unrequestedFont = new FontFace(
          "Arial",
          "url(https://external.test/font.woff2)",
        );
        document.fonts.add(unrequestedFont);
        const lab = new sdk.FingerprintLab();
        const a = await lab.collect(),
          b = await lab.collect();
        const fontAfterStandard = unrequestedFont.status;
        const extended = await new sdk.FingerprintLab({
          collectors: ["audio", "fonts", "runtime"],
          timeoutMs: 5000,
        }).collect();
        const comprehensive = await new sdk.FingerprintLab({
          preset: "comprehensive",
          timeoutMs: 5000,
        }).collect();
        const compatibility = sdk.compareDetailed(a, {
          ...a,
          sdkVersion: "0.0.0",
        });
        const old = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function () {
          return null;
        };
        let unavailable;
        try {
          unavailable = await new sdk.FingerprintLab({
            collectors: ["canvas", "webgl", "fonts"],
          }).collect();
        } finally {
          HTMLCanvasElement.prototype.getContext = old;
        }
        const controller = new AbortController();
        controller.abort();
        let abortName = "";
        try {
          await lab.collect({ signal: controller.signal });
        } catch (error) {
          abortName = error.name;
        }
        return {
          valid: sdk.isFingerprint(JSON.parse(JSON.stringify(a))),
          signals: a.signals,
          extended: extended.signals,
          comprehensive,
          comprehensiveValid: sdk.isFingerprint(comprehensive),
          compatibility,
          filteredSignature: sdk.signature(comprehensive, {
            include: ["browser", "hardware"],
          }),
          comparison: sdk.compare(a, b),
          hash: await sdk.digest(sdk.signature(a)),
          unavailable: unavailable.signals,
          localStorage: localStorage.length,
          sessionStorage: sessionStorage.length,
          cookies: document.cookie,
          abortName,
          fontStatus: unrequestedFont.status,
          fontAfterStandard,
        };
      });
      assert.equal(summary.valid, true);
      assert.equal(summary.signals.length, 8);
      assert.ok(
        summary.signals.every((s) =>
          ["success", "unsupported"].includes(s.status),
        ),
        JSON.stringify(summary.signals),
      );
      assert.equal(summary.comprehensiveValid, true);
      assert.equal(summary.comprehensive.signals.length, 24);
      assert.ok(
        summary.comprehensive.signals.every((s) =>
          ["success", "unsupported"].includes(s.status),
        ),
        JSON.stringify(
          summary.comprehensive.signals.filter((s) => s.status === "error"),
        ),
      );
      assert.equal(summary.compatibility.warnings[0].code, "sdk-mismatch");
      assert.equal(JSON.parse(summary.filteredSignature).length, 2);
      const storage = summary.comprehensive.signals.find(
        (s) => s.name === "storage",
      );
      assert.equal(storage.value.localStorage.status, "available");
      const locale = summary.comprehensive.signals.find(
        (s) => s.name === "locale",
      );
      assert.equal(locale.value.dateTimeOptions.timeZone, "UTC");
      assert.equal(summary.extended.length, 3);
      assert.ok(
        summary.extended.every((s) =>
          ["success", "unsupported"].includes(s.status),
        ),
        JSON.stringify(summary.extended),
      );
      assert.ok(summary.unavailable.every((s) => s.status === "unsupported"));
      assert.equal(summary.abortName, "AbortError");
      assert.equal(
        summary.fontStatus,
        "unloaded",
        JSON.stringify({
          afterStandard: summary.fontAfterStandard,
          afterExtended: summary.fontStatus,
          network,
          extended: summary.extended,
        }),
      );
      assert.equal(summary.hash.length, 64);
      assert.equal(summary.localStorage, 0);
      assert.equal(summary.sessionStorage, 0);
      assert.equal(summary.cookies, "");
      assert.ok(
        network.every(
          (url) =>
            url === "https://sdk.test/" ||
            url.startsWith("https://sdk.test/sdk/"),
        ),
        JSON.stringify(network),
      );
      // Insecure origins expose no Web Crypto: canvas becomes unsupported rather than fatal.
      const insecure = await context.newPage();
      await insecure.route("**/*", (route) => {
        const url = new URL(route.request().url());
        const body = modules.get(url.pathname);
        return route.fulfill({
          contentType: body ? "text/javascript" : "text/html",
          body: body ?? "<!doctype html><title>Insecure SDK test</title>",
        });
      });
      await insecure.goto("http://insecure.test/");
      const unsupported = await insecure.evaluate(async () => {
        const sdk = await import("http://insecure.test/sdk/index.js");
        const result = await new sdk.FingerprintLab({
          collectors: ["canvas"],
        }).collect();
        return result.signals[0].status;
      });
      assert.equal(unsupported, "unsupported");
      console.log(
        `${name}: standard + extended + comprehensive collectors, blocked APIs, insecure context, cancellation and no transmission/storage passed.`,
      );
    } finally {
      await browser.close();
    }
  }
  console.log(
    `Package ${pack.name}@${pack.version}: tarball, ESM, CJS and both TypeScript consumers passed.`,
  );
} finally {
  await rm(temporary, { recursive: true, force: true });
}
