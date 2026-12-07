import { test, expect } from "@playwright/test";
test("collection is opt-in, stays local, and supports comparison and export", async ({
  page,
}) => {
  const transmissions: string[] = [];
  page.on("request", (r) => {
    if (["POST", "PUT", "PATCH"].includes(r.method()))
      transmissions.push(r.url());
  });
  await page.goto("/");
  await expect(page.getByText("Ready when you are")).toBeVisible();
  await page.screenshot({
    path: "test-results/inspector-desktop.png",
    fullPage: true,
  });
  await page
    .getByLabel("Environment label", { exact: true })
    .fill("Test profile");
  await page.getByRole("button", { name: "Collect fingerprint" }).click();
  await expect(page.getByText("Collection complete")).toBeVisible();
  await expect(page.locator(".availability-bars > span")).toHaveCount(8);
  await page.screenshot({
    path: "test-results/inspector-collected.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Inspect browser", exact: true })
    .click();
  await expect(page.locator(".signal-detail")).toContainText("userAgent");
  await page.getByRole("button", { name: "Collect again" }).click();
  await page.getByRole("button", { name: "Comparison", exact: true }).click();
  await page.locator("select").nth(0).selectOption({ label: "Observation 01" });
  await page.locator("select").nth(1).selectOption({ label: "Observation 02" });
  await expect(page.locator(".comparison-summary")).toContainText(
    "signals unchanged",
  );
  await page.screenshot({
    path: "test-results/comparison.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Dataset explorer", exact: true })
    .click();
  await expect(page.locator(".dataset-row").first()).toContainText(
    "Test profile",
  );
  await page.screenshot({ path: "test-results/dataset.png", fullPage: true });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export all" }).click();
  expect((await download).suggestedFilename()).toBe("observations.json");
  expect(transmissions).toEqual([]);
  await page.getByRole("button", { name: "Clear session data" }).click();
  await expect(
    page.getByText("A clean slate for your research."),
  ).toBeVisible();
});
test("runs a labeled experiment and computes observed analytics", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Experiments", exact: true }).click();
  await page
    .getByRole("button", { name: "New experiment", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.screenshot({
    path: "test-results/experiment-modal.png",
    fullPage: true,
  });
  await page.getByLabel("Collection runs (2–20)").fill("2");
  await page.getByRole("button", { name: "Run experiment" }).click();
  await expect(
    page.getByRole("heading", { name: "Browser refresh stability" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Analytics", exact: true }).click();
  await expect(page.getByText("2 observations", { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/analytics.png", fullPage: true });
  await expect(
    page.getByText("Sample statistics, not population claims"),
  ).toBeVisible();
});
test("imports observations and rejects invalid input", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Dataset explorer", exact: true })
    .click();
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"schemaVersion":"bad"}'),
  });
  await expect(page.getByRole("status")).toContainText("invalid schema");
  const valid = {
    schemaVersion: "1",
    sdkVersion: "0.1.0",
    collectedAt: "2026-01-01T00:00:00Z",
    durationMs: 5,
    signals: [
      {
        name: "browser",
        category: "Browser",
        value: { userAgent: "test" },
        status: "success",
        durationMs: 1,
      },
    ],
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "valid.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(valid)),
  });
  await expect(page.getByText("Imported 1", { exact: true })).toBeVisible();
});

test("mobile layout keeps collection reachable without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Collect fingerprint" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "test-results/inspector-mobile.png",
    fullPage: true,
  });
});

test("all workspace views fit desktop and mobile widths", async ({ page }) => {
  for (const width of [390, 1440, 1728]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    for (const name of [
      "My fingerprint",
      "Comparison",
      "Experiments",
      "Analytics",
      "Dataset explorer",
    ]) {
      await page.getByRole("button", { name, exact: true }).click();
      await expect(page.locator("h1")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${name} at ${width}px`,
      ).toBeTruthy();
      await page.screenshot({
        path: `test-results/${name.toLowerCase().replaceAll(" ", "-")}-${width}.png`,
        fullPage: true,
      });
    }
  }
});
