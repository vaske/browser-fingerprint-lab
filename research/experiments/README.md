# Controlled experiments

Start the dashboard with `pnpm dev` before invoking the runner. The runner loads the standalone SDK through Vite; it does not click through the dashboard or transmit observations. Output is written only to the requested local files. Dataset directories are excluded from version control.

```
pnpm exec playwright install chromium firefox webkit
pnpm experiment --browser chromium --runs 20 --environment chrome-linux-default --output research/datasets/chromium.json
pnpm experiment --browser firefox --runs 20 --environment firefox-linux-default --output research/datasets/firefox.json
python3 research/analysis/analyze.py research/datasets/chromium.json --output research/datasets/report.json
```

Browser names select Playwright's bundled engines, not necessarily a user's installed branded browser. Each invocation creates one fresh headless browser context. Every run navigates a new document in the same context. A manifest records engine version, hypothesis, environment, and automation label. Record OS version, hardware, privacy configuration, viewport and relevant flags separately before comparing environments. Headless results must not be presented as manually operated browser results.

For browser/computer restarts and private-mode conditions, collect through the inspector, export observations, and import the exports into a new session. Apply the same environment label only to repeated observations of the same browser/profile/configuration. Never equate an environment label with a persistent device identifier.
