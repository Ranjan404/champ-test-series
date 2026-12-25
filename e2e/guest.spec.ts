import { expect, test } from "@playwright/test";

// Logged-out visitors: browse every set list, take the free PYQ and GK/GS preview sets, and get sent to login
// (and back) for anything else. The free attempt lives in a cookie only.

test("guest browses lists and is sent to login for locked sets", async ({ page }) => {
  for (const path of ["/practice", "/pyq", "/gk", "/full-length", "/tre4", "/daily"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByText("You're browsing as a guest.")).toBeVisible();
  }

  // The dashboard and every non-free test stay private, with a return link to where the visitor was going.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
  for (const path of ["/pyq/2", "/gk/2", "/practice/1", "/full-length/1", "/tre4/1", "/daily/test", "/pyq/2/result"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/login\?next=/);
  }

  // Clicking a locked set goes to login, then straight back to that set after logging in.
  await page.goto("/pyq");
  await page.getByRole("link", { name: "Login to start" }).first().click();
  await expect(page).toHaveURL(/\/login\?next=%2Fpyq%2F2$/);
  await expect(page.getByText("Log in to start this test.")).toBeVisible();
});

test("guest APIs: only the free set, no cross-site posts", async ({ request }) => {
  expect((await request.post("/api/pyq/2/start")).status()).toBe(401);
  expect((await request.post("/api/gk/2/start")).status()).toBe(401);
  expect((await request.post("/api/pyq/99/start")).status()).toBe(401);
  expect((await request.get("/api/pyq")).status()).toBe(401);
  expect((await request.post("/api/sets/1/start")).status()).toBe(401);
  expect((await request.post("/api/pyq/1/start", { headers: { origin: "https://evil.example" } })).status()).toBe(403);

  const start = await request.post("/api/pyq/1/start");
  expect(start.status()).toBe(200);
  const body = await start.text();
  expect(body).toContain('"status":"in_progress"');
  // No answers before submitting.
  expect(body).not.toContain('"correct":[');
});

test("guest takes the free PYQ preview, sees the result, retries", async ({ page }) => {
  await page.goto("/pyq");
  await expect(page.getByText("Free preview", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Start set" }).click();
  await expect(page).toHaveURL(/\/pyq\/1$/);
  await expect(page.getByRole("timer")).toBeVisible();
  await page.getByRole("radio").first().click();
  await page.getByRole("button", { name: "Save & Next" }).click();
  await expect(page.getByRole("heading", { name: /Question 2\b/ })).toBeVisible();
  await page.getByRole("button", { name: "Submit" }).first().click();
  await page.getByRole("button", { name: "Submit test" }).click();
  await expect(page).toHaveURL(/\/pyq\/1\/result$/);
  await expect(page.getByText("This was a free preview.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Next set" })).toHaveCount(0);

  // Only a cookie holds the attempt: the list shows it as completed for this browser.
  await page.goto("/pyq");
  await expect(page.getByRole("link", { name: "View result" })).toBeVisible();

  await page.goto("/pyq/1/result");
  await page.getByRole("button", { name: "Retry this set" }).first().click();
  await page.getByRole("button", { name: "Yes, reset" }).click();
  await expect(page).toHaveURL(/\/pyq\/1$/);
  await expect(page.getByRole("heading", { name: /Question 1\b/ })).toBeVisible();
});

test("guest takes the free GK/GS preview", async ({ page }) => {
  await page.goto("/gk/1");
  await expect(page.getByRole("timer")).toBeVisible();
  await page.getByRole("button", { name: "Submit" }).first().click();
  await page.getByRole("button", { name: "Submit test" }).click();
  await expect(page).toHaveURL(/\/gk\/1\/result$/);
  await expect(page.getByText("This was a free preview.")).toBeVisible();
});

test("security headers are set", async ({ request }) => {
  const res = await request.get("/login");
  expect(res.headers()["x-frame-options"]).toBe("DENY");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  expect(res.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
});
