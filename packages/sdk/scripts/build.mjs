import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));
const manifest = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
);
const source = await readFile(
  new URL("../src/version.ts", import.meta.url),
  "utf8",
);
if (!source.includes(`SDK_VERSION = "${manifest.version}"`))
  throw new Error("SDK_VERSION and package version differ");
await rm(new URL("../dist/", import.meta.url), {
  recursive: true,
  force: true,
});
for (const args of [
  [],
  [
    "--module",
    "CommonJS",
    "--moduleResolution",
    "Node",
    "--outDir",
    "dist/cjs",
  ],
]) {
  const result = spawnSync(
    process.execPath,
    [require.resolve("typescript/bin/tsc"), "-p", "tsconfig.json", ...args],
    { cwd: root, stdio: "inherit" },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}
await mkdir(new URL("../dist/cjs/", import.meta.url), { recursive: true });
await writeFile(
  new URL("../dist/cjs/package.json", import.meta.url),
  '{"type":"commonjs"}\n',
);
