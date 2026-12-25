import { test, expect } from "@playwright/test";

async function mockLiveFeed(page: import("@playwright/test").Page) {
  await page.route("**/transit/v1/buses?*", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        feed_age_s: 12,
        matched: 2,
        buses: [
          {
            bus: "KA51AJ8645",
            route: "500-D",
            lat: 12.9301,
            lon: 77.6805,
            bearing: 104,
            fix_age_s: 41,
            service: "Ordinary",
          },
          {
            bus: "KA57F1781",
            route: "KIA-8",
            lat: 12.9394,
            lon: 77.6956,
            bearing: 289,
            fix_age_s: 20,
            service: "Vayu Vajra (airport)",
            ac: true,
          },
        ],
      }),
    });
  });
  await page.route("**/transit/v1/departures?*", async (route) => {
    const url = new URL(route.request().url());
    const apiRoute = url.searchParams.get("route");
    const arrival = apiRoute === "500-D" ? 4 : apiRoute === "500-CA" ? 6 : 9;
    const bus = apiRoute === "500-D" ? "KA51AJ8645" : apiRoute === "500-CA" ? "KA01AR0391" : "KA57F1781";
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        live: {
          buses: [
            {
              at: "13:10",
              route: apiRoute,
              towards: apiRoute === "500-D" ? "Hebbala" : apiRoute === "500-CA" ? "ITPL" : "Kempegowda International Airport",
              bus,
              in_min: arrival,
              delay_min: 1,
            },
          ],
        },
      }),
    });
  });
}

test("desktop: renders live vehicles and arrivals; saved trips and route detail work", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await mockLiveFeed(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Less waiting. More Bengaluru." })).toBeVisible();
  await expect(page.locator(".route-card")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /BMTC route 500D/ })).toContainText("4");
  await expect(page.locator(".map-bus-marker")).toHaveCount(2);
  await expect(page.locator(".demo-gps")).toContainText("Live BMTC GPS");
  await page.screenshot({ path: "artifacts/desktop.png", fullPage: true });

  await page.getByRole("button", { name: "Save this trip", exact: true }).click();
  await page.getByRole("button", { name: /Saved trips/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.locator(".saved-trip-card")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.reload();
  await mockLiveFeed(page);
  await expect(page.getByRole("button", { name: "Unsave this trip", exact: true })).toBeVisible();

  await page.getByRole("button", { name: /BMTC route 500CA/ }).click();
  await expect(page.locator(".route-card.selected .route-number")).toHaveText("500CA");
  await page.getByRole("button", { name: "View route", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.locator(".detail-arrival")).toContainText("6");
  await page.screenshot({ path: "artifacts/route-details.png", fullPage: true });
  expect(errors).toEqual([]);
});

test("mobile: responsive planning and saved trips navigation", async ({ page }) => {
  await mockLiveFeed(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".route-card")).toHaveCount(3);
  await page.screenshot({ path: "artifacts/mobile.png", fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.getByLabel("From", { exact: true }).fill("Aga");
  await page.getByRole("option", { name: /Agara/ }).click();
  await page.getByRole("button", { name: "Find buses", exact: true }).click();
  await expect(page.locator(".summary-stops")).toContainText("Agara");
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("button", { name: "Saved trips", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
});

test("route search validation and live ETA reminder", async ({ page }) => {
  await mockLiveFeed(page);
  await page.goto("/");
  await page.getByLabel("From", { exact: true }).fill("Unknown stop");
  await page.getByRole("button", { name: "Find buses", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Choose a stop");
  await page.getByLabel("From", { exact: true }).fill("Marathahalli");
  await page.getByRole("button", { name: "Find buses", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Choose a different destination");
  await page.getByLabel("From", { exact: true }).fill("Bellandur");
  await page.getByRole("button", { name: "Find buses", exact: true }).click();
  await page.getByRole("button", { name: "Explore routes" }).click();
  await page.getByLabel("BUS NUMBER", { exact: true }).fill("999");
  await page.getByRole("button", { name: "Find buses", exact: true }).click();
  await expect(page.getByText("No tracked route matches that search.")).toBeVisible();
  await page.getByRole("button", { name: "Show supported routes" }).click();
  await expect(page.locator(".route-card")).toHaveCount(3);
  await page.getByRole("button", { name: "View route", exact: true }).click();
  await page.getByRole("button", { name: "Remind me before it arrives" }).click();
  await page.getByRole("button", { name: "5 min away" }).click();
  await page.getByRole("button", { name: "Set my reminder" }).click();
  await expect(page.getByRole("status")).toContainText("Live arrival reminder set");
  await expect(page.getByRole("status")).toContainText("Live 500D arrival is about 4 min away");
});
