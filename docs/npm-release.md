# Publish @vaske/fingerprint-lab

Run from the repository root, with Node 24 and pnpm 10 installed.

## Release state

Version **0.1.0 is already published**: https://www.npmjs.com/package/@vaske/fingerprint-lab/v/0.1.0. Do not run publish on the current version again. The next prepared release is **0.2.0**, including SDK presets, cancellation, optional collectors and cross-engine validation; it has not yet been published.

Install the citation validator with `python3 -m pip install cffconvert==2.0.0` (prefer a virtual environment). Keep `CITATION.cff` version aligned with the SDK.

Before subsequent releases, update `packages/sdk/package.json` and `SDK_VERSION` in `packages/sdk/src/version.ts` to the same new version. Use a patch for compatible fixes, a minor for compatible additions, and document any breaking changes explicitly. While the SDK is pre-1.0, use a new minor version for intentional breaking API changes. Record the final change in CHANGELOG.md and validate from a clean checkout. The SDK build rejects mismatched package and runtime versions.

## Validate and inspect

```sh
pnpm install --frozen-lockfile
cffconvert --validate
pnpm check
pnpm test:sdk
pnpm build:sdk
pnpm exec playwright install chromium firefox webkit
pnpm test:package:all
cd packages/sdk
npm pack --dry-run
```

The package check installs the actual tarball in an isolated temporary project and checks ESM, CommonJS, TypeScript declarations and browser collection across Chromium, Firefox and WebKit. Package files should contain only dist, README, LICENSE and package.json; never research observations or dashboard assets.

## Authenticate and publish

```sh
npm login --registry=https://registry.npmjs.org/
npm whoami --registry=https://registry.npmjs.org/
# Must show vaske, or an account authorized to publish under @vaske.
npm publish --access public --registry=https://registry.npmjs.org/
```

Complete npm's browser login and any required MFA prompt locally. Do not put tokens in repository files or chat. The @vaske user scope must belong to your npm account. npm may require additional MFA or account verification before allowing publication.

The package's prepack hook builds both formats; prepublishOnly runs SDK unit tests. Verify the chosen new version after publication (substitute it for VERSION):

```sh
npm view @vaske/fingerprint-lab@VERSION version dist.integrity
```

In a separate consumer project:

```sh
npm install @vaske/fingerprint-lab
node --input-type=module -e "import {SDK_VERSION} from '@vaske/fingerprint-lab'; console.log(SDK_VERSION)"
```

Actual browser collection needs a browser, not the Node import check. See the package README for usage. For subsequent releases, update package.json and SDK_VERSION together and rerun validation. Published versions cannot be overwritten.

## GitHub release order

Push the reviewed source to `main`, confirm CI passes, then select the next npm version and publish deliberately using the commands above. Tag the matching source commit after the publish succeeds. No workflow in this repository automatically publishes to npm. Package tags should distinguish the SDK, for example `sdk-v0.1.1`, so future backend releases need not share its version.
