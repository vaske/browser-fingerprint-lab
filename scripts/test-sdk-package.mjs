import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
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
    `import {FingerprintLab,SDK_VERSION} from '@vaske/fingerprint-lab'; if(SDK_VERSION!=='${pack.version}') throw Error('Version mismatch'); const r=await new FingerprintLab({collectors:[]}).collect(); if(r.signals.length) throw Error('Import side effects');`,
  ]);
  run(process.execPath, [
    "-e",
    `const {FingerprintLab,SDK_VERSION}=require('@vaske/fingerprint-lab'); if(typeof FingerprintLab!=='function'||SDK_VERSION!=='${pack.version}')throw Error('CJS exports');`,
  ]);
  const consumer = `import {FingerprintLab,type FingerprintResult,type SignalCollector,UnsupportedSignalError} from '@vaske/fingerprint-lab';\nconst custom:SignalCollector={name:'custom',category:'test',collect(){throw new UnsupportedSignalError('unavailable')}};\nconst result:Promise<FingerprintResult>=new FingerprintLab({collectors:[custom],timeoutMs:50}).collect();\nvoid result;`;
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
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const network = [];
    page.on("request", (request) => network.push(request.url()));
    const source = await readFile(
      join(temporary, "node_modules/@vaske/fingerprint-lab/dist/index.js"),
      "utf8",
    );
    await page.route("https://sdk.test/**", (route) =>
      route.fulfill({
        contentType: route.request().url().endsWith("sdk.js")
          ? "text/javascript"
          : "text/html",
        body: route.request().url().endsWith("sdk.js")
          ? source
          : "<!doctype html><title>SDK package test</title>",
      }),
    );
    await page.goto("https://sdk.test/");
    const summary = await page.evaluate(async () => {
      const sdk = await import("https://sdk.test/sdk.js");
      const lab = new sdk.FingerprintLab();
      const a = await lab.collect(),
        b = await lab.collect();
      const parsed = JSON.parse(JSON.stringify(a));
      const oldGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function () {
        return null;
      };
      let unavailable;
      try {
        unavailable = await new sdk.FingerprintLab({
          collectors: ["canvas", "webgl"],
        }).collect();
      } finally {
        HTMLCanvasElement.prototype.getContext = oldGetContext;
      }
      return {
        valid: sdk.isFingerprint(parsed),
        signals: a.signals,
        comparison: sdk.compare(a, b),
        hash: await sdk.digest(sdk.signature(a)),
        unavailable: unavailable.signals,
        localStorage: localStorage.length,
        cookies: document.cookie,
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
    assert.ok(summary.unavailable.every((s) => s.status === "unsupported"));
    assert.equal(summary.hash.length, 64);
    assert.equal(summary.localStorage, 0);
    assert.equal(summary.cookies, "");
    assert.deepEqual(network, ["https://sdk.test/", "https://sdk.test/sdk.js"]);
    console.log(
      `Package ${pack.name}@${pack.version}: tarball, ESM, CJS, both TypeScript consumers and Chromium collectors passed.`,
    );
  } finally {
    await browser.close();
  }
} finally {
  await rm(temporary, { recursive: true, force: true });
}
