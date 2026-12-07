# Contributing

Use Node 24 and pnpm 10.28.2. Clone the repository and install the locked dependencies:

```sh
git clone https://github.com/vaske/browser-fingerprint-lab.git
cd browser-fingerprint-lab
pnpm install --frozen-lockfile
pnpm exec playwright install chromium firefox webkit
```

Install `cffconvert==2.0.0` in a Python virtual environment to validate citation metadata.

Run validation before proposing changes:

```sh
cffconvert --validate
pnpm check
pnpm test
pnpm build
pnpm test:package:all
pnpm test:browser
python3 -m unittest discover -s research/analysis -p 'test_*.py'
```

The dashboard runs with `pnpm dev` on 5173; browser tests use an isolated server on 5189 and stop it when finished. Package tests use a temporary consumer project and do not need a server port.

Add meaningful tests for collector isolation, normalization and analysis changes. Document new signals, availability and privacy impact. Do not commit identifying datasets, fabricate measurements or describe same-environment repetitions as independent devices. Research protocol changes should state hypotheses before results are interpreted.

SDK releases are deliberate, versioned actions after CI passes; pushing a branch does not publish a package. See [release instructions](docs/npm-release.md).
